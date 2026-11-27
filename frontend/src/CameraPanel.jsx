import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

const DIMENSIONS = [
  ["eye_contact", "Eye contact"],
  ["posture", "Posture"],
  ["expression", "Expression"],
  ["movement", "Movement"],
  ["framing_and_lighting", "Framing and light"],
];
const RATING_LABEL = { good: "Good", okay: "Okay", needs_work: "Needs work" };

function pickMime() {
  const options = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  return options.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || "";
}

function messageFor(err) {
  if (err.name === "NotAllowedError")
    return "Camera permission was blocked. Click the camera icon in the address bar and choose Allow.";
  if (err.name === "NotFoundError") return "No camera or microphone was found on this device.";
  if (err.name === "NotReadableError") return "Another app is using the camera. Close it and try again.";
  return err.message || "Could not start the camera.";
}

/**
 * Self-view + recording for the mock interview.
 *  active      true while the student is answering (recording runs then)
 *  questionKey which question the recording belongs to
 * Recordings stay in the browser. Nothing is uploaded.
 */
export default function CameraPanel({ active, questionKey, question = "" }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(0);
  const keyRef = useRef(questionKey);
  const clipsRef = useRef({});

  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);
  const [isRec, setIsRec] = useState(false);
  const [clips, setClips] = useState({});
  const framesRef = useRef({});
  const [frameCounts, setFrameCounts] = useState({});
  const [observations, setObservations] = useState({});
  const [observing, setObserving] = useState(false);
  const [obsError, setObsError] = useState("");

  useEffect(() => {
    keyRef.current = questionKey;
  }, [questionKey]);

  useEffect(() => {
    clipsRef.current = clips;
  }, [clips]);

  const stopCamera = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    cancelAnimationFrame(rafRef.current);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
    setLevel(0);
  }, []);

  const startCamera = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot use the camera. Please use Chrome or Edge.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      setOn(true);

      // simple microphone level meter
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setLevel(Math.min(1, avg / 70));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      setError(messageFor(err));
    }
  };

  // show the live stream in the <video> once it exists
  useEffect(() => {
    if (on && videoRef.current) videoRef.current.srcObject = streamRef.current;
  }, [on]);

  // record while the student is answering
  useEffect(() => {
    if (!on || !streamRef.current) return;

    if (active) {
      if (!window.MediaRecorder) return;
      chunksRef.current = [];
      const mimeType = pickMime();
      const recorder = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      const forKey = keyRef.current;

      recorder.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || "video/webm";
        const url = URL.createObjectURL(new Blob(chunksRef.current, { type }));
        setClips((c) => {
          if (c[forKey]) URL.revokeObjectURL(c[forKey].url);
          return { ...c, [forKey]: { url, ext: type.includes("mp4") ? "mp4" : "webm" } };
        });
        setIsRec(false);
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRec(true);
    } else if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  }, [active, on]);

  // turn everything off when leaving the page
  useEffect(
    () => () => {
      stopCamera();
      Object.values(clipsRef.current).forEach((c) => URL.revokeObjectURL(c.url));
    },
    [stopCamera]
  );

  // ---- AI observer: snapshots while answering ----
  const captureFrame = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const w = 480;
    const h = Math.round((w * v.videoHeight) / v.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(v, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.65);
  };

  useEffect(() => {
    if (!on || !active) return;
    const key = keyRef.current;
    framesRef.current[key] = [];
    setFrameCounts((c) => ({ ...c, [key]: 0 }));

    const grab = () => {
      const frame = captureFrame();
      if (!frame) return;
      const list = framesRef.current[key];
      if (list.length >= 40) list.shift();
      list.push(frame);
      setFrameCounts((c) => ({ ...c, [key]: list.length }));
    };
    const first = setTimeout(grab, 1200);
    const timer = setInterval(grab, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [active, on]);

  const observe = async () => {
    const all = framesRef.current[questionKey] || [];
    const frames =
      all.length <= 6
        ? all
        : Array.from({ length: 6 }, (_, i) => all[Math.round((i * (all.length - 1)) / 5)]);

    setObserving(true);
    setObsError("");
    try {
      const data = await api.post("/ai/observe-answer/", { question, frames });
      setObservations((o) => ({ ...o, [questionKey]: data.observation }));
    } catch (err) {
      setObsError(err.message);
    } finally {
      setObserving(false);
    }
  };

  const frameCount = frameCounts[questionKey] || 0;
  const obs = observations[questionKey];

  const clip = clips[questionKey];

  return (
    <section className="cp" aria-label="Camera">
      <style>{css}</style>

      <div className="cp-view">
        {on ? (
          <>
            <video ref={videoRef} className="cp-video" autoPlay muted playsInline />
            {isRec && (
              <span className="cp-rec">
                <i /> REC
              </span>
            )}
            <div className="cp-meter" aria-hidden="true">
              <i style={{ transform: `scaleX(${level})` }} />
            </div>
          </>
        ) : (
          <div className="cp-off">
            <span aria-hidden="true">📷</span>
            <p>Camera is off</p>
          </div>
        )}
      </div>

      <div className="cp-side">
        <h4>Video practice</h4>
        <p>
          Turn the camera on to see yourself while you answer. When you press Speak answer, your
          answer is recorded so you can watch it back. Recordings stay on your device.
        </p>

        {on ? (
          <button type="button" className="cp-btn" onClick={stopCamera}>
            Turn off camera
          </button>
        ) : (
          <button type="button" className="cp-btn primary" onClick={startCamera}>
            Turn on camera
          </button>
        )}

        {error && (
          <div className="cp-error" role="alert">
            {error}
          </div>
        )}

        {clip && (
          <div className="cp-clip">
            <span>Watch your answer back</span>
            <video src={clip.url} controls playsInline />
            <a href={clip.url} download={`answer-${questionKey + 1}.${clip.ext}`}>
              Download recording
            </a>
          </div>
        )}
      </div>
      <div className="cp-observe">
        <div className="cp-obs-head">
          <div>
            <h4>AI observer</h4>
            <p>
              After you answer, the AI looks at snapshots from your video and comments on eye
              contact, posture, expression, movement and framing. Pressing the button sends up
              to 6 small snapshots to the AI service. Nothing is sent before that.
            </p>
          </div>
          <button
            type="button"
            className="cp-btn primary"
            onClick={observe}
            disabled={observing || active || frameCount < 2}
          >
            {observing ? "AI is watching…" : "Observe my answer"}
          </button>
        </div>

        {frameCount < 2 && !obs && (
          <p className="cp-hint">
            Turn the camera on and record an answer (at least about 5 seconds) to unlock this.
          </p>
        )}
        {obsError && (
          <div className="cp-error" role="alert">
            {obsError}
          </div>
        )}

        {obs && (
          <div className="cp-result">
            <div className="cp-score">
              <b>{obs.overall_score}</b>
              <span>/100 on-camera presence</span>
            </div>

            <div className="cp-dims">
              {DIMENSIONS.map(([key, label]) => (
                <div key={key} className={`cp-dim r-${obs[key].rating}`}>
                  <div>
                    <b>{label}</b>
                    <em>{RATING_LABEL[obs[key].rating]}</em>
                  </div>
                  <p>{obs[key].note}</p>
                </div>
              ))}
            </div>

            <div className="cp-lists">
              {obs.strengths.length > 0 && (
                <div>
                  <h5>What went well</h5>
                  <ul>{obs.strengths.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              )}
              {obs.improvements.length > 0 && (
                <div>
                  <h5>Try this next time</h5>
                  <ul>{obs.improvements.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              )}
            </div>
            <p className="cp-hint">
              This is practice feedback from a few snapshots, so treat it as a guide, not a verdict.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.cp{display:grid;grid-template-columns:260px 1fr;gap:20px;margin:0 0 22px;padding:16px;border-radius:20px;
  border:1px solid var(--line,rgba(150,165,255,.16));background:rgba(4,5,22,.45)}
.cp-view{position:relative;aspect-ratio:4/3;border-radius:14px;overflow:hidden;background:#04051a;
  border:1px solid var(--line,rgba(150,165,255,.16))}
.cp-video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
.cp-off{height:100%;display:grid;place-content:center;justify-items:center;gap:4px;color:var(--muted,#8e96cc)}
.cp-off span{font-size:34px}
.cp-off p{margin:0;font-size:14px}
.cp-rec{position:absolute;top:10px;left:10px;display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;
  background:rgba(0,0,0,.6);color:#fff;font-size:12px;font-weight:600;letter-spacing:.04em}
.cp-rec i{width:8px;height:8px;border-radius:50%;background:#ff3d6b;animation:cp-blink 1s steps(1) infinite}
@keyframes cp-blink{50%{opacity:.2}}
.cp-meter{position:absolute;left:10px;right:10px;bottom:10px;height:5px;border-radius:5px;background:rgba(255,255,255,.18);overflow:hidden}
.cp-meter i{display:block;height:100%;transform-origin:left;transition:transform .08s;
  background:linear-gradient(90deg,var(--cyan,#38e1ff),var(--violet,#8b5cff))}
.cp-side h4{margin:0 0 6px;font:600 16px 'Sora',sans-serif}
.cp-side p{margin:0 0 14px;font-size:14px;line-height:1.55;color:var(--muted,#8e96cc)}
.cp-btn{padding:10px 18px;border-radius:99px;border:1px solid var(--line,rgba(150,165,255,.3));background:rgba(255,255,255,.06);
  color:var(--text,#eef0ff);font:500 14px 'Space Grotesk',sans-serif;cursor:pointer;transition:.2s}
.cp-btn:hover{background:rgba(255,255,255,.13)}
.cp-btn.primary{border:none;color:#050720;font-weight:600;background:linear-gradient(120deg,var(--violet,#8b5cff),var(--cyan,#38e1ff))}
.cp-btn:focus-visible,.cp-clip a:focus-visible{outline:2px solid var(--cyan,#38e1ff);outline-offset:3px}
.cp-error{margin-top:12px;padding:10px 12px;border-radius:10px;font-size:13px;line-height:1.5;
  background:rgba(255,92,92,.1);border:1px solid rgba(255,92,92,.4);color:#ffb4b4}
.cp-clip{margin-top:14px;display:grid;gap:8px;max-width:320px}
.cp-clip span{font-size:13px;color:var(--muted,#8e96cc)}
.cp-clip video{width:100%;border-radius:12px;background:#000}
.cp-clip a{font-size:13px;color:var(--cyan,#38e1ff)}
@media (max-width:640px){.cp{grid-template-columns:1fr}.cp-view{max-width:320px}}
@media (prefers-reduced-motion:reduce){.cp-rec i{animation:none}}
.cp-observe{grid-column:1/-1;padding-top:16px;border-top:1px solid var(--line,rgba(150,165,255,.16))}
.cp-obs-head{display:flex;gap:18px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.cp-obs-head>div{flex:1 1 320px}
.cp-btn:disabled{opacity:.45;cursor:not-allowed}
.cp-hint{margin:10px 0 0;font-size:13px;color:var(--muted,#8e96cc)}
.cp-result{margin-top:14px;display:grid;gap:16px}
.cp-score{display:flex;align-items:baseline;gap:10px}
.cp-score b{font:300 44px 'Sora',sans-serif;background:linear-gradient(120deg,var(--violet,#8b5cff),var(--cyan,#38e1ff));-webkit-background-clip:text;background-clip:text;color:transparent}
.cp-score span{color:var(--muted,#8e96cc);font-size:14px}
.cp-dims{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.cp-dim{padding:14px;border-radius:14px;border:1px solid var(--line,rgba(150,165,255,.16));background:rgba(255,255,255,.04)}
.cp-dim>div{display:flex;justify-content:space-between;align-items:center;gap:8px}
.cp-dim b{font-size:14px}
.cp-dim em{font-style:normal;font-size:12px;padding:2px 10px;border-radius:99px}
.cp-dim p{margin:8px 0 0;font-size:13px;line-height:1.5;color:var(--muted,#8e96cc)}
.r-good em{background:rgba(77,255,176,.14);color:#4dffb0}
.r-okay em{background:rgba(255,206,92,.14);color:#ffd36b}
.r-needs_work em{background:rgba(255,92,120,.14);color:#ff8fa5}
.cp-lists{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.cp-lists h5{margin:0 0 6px;font-size:14px}
.cp-lists ul{margin:0;padding-left:18px;font-size:13px;line-height:1.6;color:var(--muted,#8e96cc)}
`;
