import { useCallback, useEffect, useRef, useState } from "react";

// Names of female English voices on Windows, Mac, Android and Chrome; and male ones to avoid.
const FEMALE = /female|woman|zira|aria|jenny|samantha|karen|moira|tessa|fiona|veena|heera|neerja|swara|susan|hazel|catherine|serena|libby|sonia|natasha|emma|ava|allison|kalpana|raveena|lekha|google us english/i;
const MALE = /\bmale\b|david|mark|james|george|rishi|daniel|alex\b|fred|ravi|prabhat|guy\b|ryan|brian|thomas|oliver|arthur|hemant|madhur|aaron|evan|eric/i;

function score(v) {
  if (!/^en/i.test(v.lang)) return -100;
  let s = 0;
  if (/en[-_]IN/i.test(v.lang)) s += 40; // an Indian English voice is easiest to follow here
  if (/natural|online/i.test(v.name)) s += 25; // neural voices sound most human
  if (FEMALE.test(v.name)) s += 60;
  if (MALE.test(v.name)) s -= 80;
  return s;
}

const rank = (list) =>
  list
    .filter((v) => /^en/i.test(v.lang))
    .sort((a, b) => score(b) - score(a));

// Speaks with the best female English voice the browser has. speak() always finishes
// (even if the browser fails to say "done"), so the interview can never get stuck.
export function useInterviewerVoice() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [voices, setVoices] = useState([]);
  const [chosen, setChosen] = useState(() => localStorage.getItem("hr_voice") || "");
  const [muted, setMuted] = useState(false);
  const keep = useRef(null); // browsers drop an utterance that nobody references
  const finish = useRef(null);

  useEffect(() => {
    if (!supported) return undefined;
    const synth = window.speechSynthesis;
    const load = () => setVoices(rank(synth.getVoices()));
    load();
    synth.addEventListener("voiceschanged", load);
    return () => synth.removeEventListener("voiceschanged", load);
  }, [supported]);

  const picked = voices.find((v) => v.name === chosen) || voices[0] || null;
  const pickedRef = useRef(null);
  const mutedRef = useRef(false);
  useEffect(() => {
    pickedRef.current = picked;
    mutedRef.current = muted;
  });

  const cancel = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    finish.current?.("cancelled");
  }, [supported]);

  const speak = useCallback(
    (text, onBoundary) =>
      new Promise((resolve) => {
        if (!supported || mutedRef.current || !text) return resolve("skipped");
        const synth = window.speechSynthesis;
        const u = new SpeechSynthesisUtterance(text);
        const voice = pickedRef.current;
        if (voice) {
          u.voice = voice;
          u.lang = voice.lang;
        } else {
          u.lang = "en-IN";
        }
        u.rate = 0.94;
        u.pitch = 1.08;
        let over = false;
        const done = (why) => {
          if (over) return;
          over = true;
          clearTimeout(guard);
          finish.current = null;
          resolve(why);
        };
        const guard = setTimeout(() => {
          synth.cancel();
          done("timeout");
        }, Math.max(5000, text.length * 110 + 3000));
        u.onboundary = (e) => onBoundary?.(e.charIndex, e.charLength || 0);
        u.onend = () => done("end");
        u.onerror = () => done("error");
        finish.current = done;
        keep.current = u;
        synth.speak(u);
      }),
    [supported],
  );

  const choose = (name) => {
    setChosen(name);
    localStorage.setItem("hr_voice", name);
  };

  return {
    supported,
    voices,
    voiceName: picked?.name || "",
    chooseVoice: choose,
    muted,
    setMuted: (m) => {
      setMuted(m);
      if (m) cancel();
    },
    speak,
    cancel,
  };
}
