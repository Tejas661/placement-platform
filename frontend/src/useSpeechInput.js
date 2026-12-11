import { useCallback, useEffect, useRef, useState } from "react";

const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

// Turns the student's voice into text. onText(fullText) is called while they speak.
export function useSpeechInput(onText) {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const rec = useRef(null);
  const want = useRef(false);
  const base = useRef("");
  const last = useRef("");
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  });

  const stop = useCallback(() => {
    want.current = false;
    setListening(false);
    try {
      rec.current?.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  const begin = useCallback(() => {
    const r = new SR();
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let finals = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i += 1) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) finals += piece;
        else interim += piece;
      }
      last.current = (base.current + finals + interim).replace(/\s+/g, " ");
      cb.current(last.current);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setProblem("Microphone access is blocked. Allow it in the address bar, or type your answer.");
        want.current = false;
      } else if (e.error === "audio-capture") {
        setProblem("No microphone found. You can type your answer instead.");
        want.current = false;
      }
    };
    r.onend = () => {
      // the browser stops after a pause in speech: carry on while the student still wants to talk
      if (want.current) {
        base.current = `${last.current} `;
        try {
          r.start();
          return;
        } catch {
          /* fall through and stop */
        }
      }
      setListening(false);
    };
    rec.current = r;
    r.start();
  }, []);

  const start = useCallback(
    (currentText = "") => {
      if (!SR) return false;
      stop();
      setProblem("");
      base.current = currentText.trim() ? `${currentText.trim()} ` : "";
      last.current = currentText;
      want.current = true;
      try {
        begin();
        setListening(true);
        return true;
      } catch {
        want.current = false;
        return false;
      }
    },
    [begin, stop],
  );

  useEffect(() => stop, [stop]);

  return { supported: !!SR, listening, problem, start, stop };
}
