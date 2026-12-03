import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api";
import { useProctor } from "./useProctor";
import CameraDock from "./CameraDock";
import { loadDetector } from "./faceMonitor";

const RULES = [
  "Your camera must stay on for the whole interview. If it turns off, the interview is paused.",
  "The AI watches the camera. Only you may be visible. If another person appears, or your face is hidden for about 5 seconds, the interview is paused and it is a warning.",
  "Leaving this tab or window (even for 1 second) or exiting full screen is a warning. Pasting is blocked and counts too.",
  "You get 2 warnings. The next violation ends the interview at once, and it cannot be taken again.",
  "Copying, right-clicking and losing internet are written in the report, but are not warnings.",
];

const requestFullscreen = () =>
  document.documentElement
    .requestFullscreen?.()
    .then(() => navigator.keyboard?.lock?.(["Escape"]).catch(() => {}))
    .catch(() => {});

const exitFullscreen = () => {
  navigator.keyboard?.unlock?.();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
};

async function checkCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  stream.getTracks().forEach((t) => t.stop());
}

const cameraError = (err) =>
  err.name === "NotAllowedError" || err.name === "NotFoundError"
    ? "A working camera is required to start. Allow camera access and try again."
    : err.message;

/* ---------- wraps the interview: camera dock, pause overlay, warnings ---------- */
function Shell({ session, onFinish, children }) {
  const navigate = useNavigate();
  const proctored = !!session;
  const proctor = useProctor(session?.session_id, proctored);
  const [cam, setCam] = useState({ on: null, problem: null });
  const [camKey, setCamKey] = useState(0);
  const [acked, setAcked] = useState(0);
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [finishing, setFinishing] = useState(false);
  const terminated = proctor.status === "terminated";

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  useEffect(() => exitFullscreen, []);
  useEffect(() => {
    if (terminated) exitFullscreen();
  }, [terminated]);

  // what is stopping the interview right now (if anything)
  let reason = null;
  if (cam.on === null) {
    reason = { title: "Starting camera…", body: "Please wait a moment." };
  } else if (cam.on === false) {
    reason = {
      title: "Camera is off",
      body: "The interview cannot run without your camera. Turn it back on to continue.",
      action: ["Turn camera on", () => { setCam({ on: null, problem: null }); setCamKey((k) => k + 1); }],
    };
  } else if (cam.problem === "multiple_faces") {
    reason = {
      title: "More than one person detected",
      body: "Only you may be in front of the camera. Ask others to leave. The interview continues automatically once only you are visible.",
    };
  } else if (cam.problem === "no_face") {
    reason = {
      title: "We cannot see your face",
      body: "Sit in front of the camera with your face clearly visible and well lit. The interview continues automatically.",
    };
  } else if (proctored && !full) {
    reason = {
      title: "Full screen is off",
      body: "The interview must run in full screen.",
      action: ["Return to full screen", requestFullscreen],
    };
  } else if (proctored && proctor.strikes > acked) {
    reason = {
      title: proctor.strikes >= proctor.max ? "Final warning" : `Warning ${proctor.strikes} of ${proctor.max}`,
      body: proctor.message,
      action: ["I understand, continue", () => setAcked(proctor.strikes)],
    };
  }

  // stop speech and recording while the interview is paused
  useEffect(() => {
    if (reason) window.dispatchEvent(new Event("interview-pause"));
  }, [reason?.title]);

  const finish = async () => {
    setFinishing(true);
    try {
      if (proctored) await api.post(`/ai/proctor/${session.session_id}/finish/`);
    } catch {
      /* the server already ended it */
    }
    exitFullscreen();
    onFinish(terminated ? "terminated" : "completed");
  };

  if (terminated) {
    return (
      <div className="pg-overlay" role="alertdialog" aria-labelledby="pg-t">
        <style>{css}</style>
        <div className="pg-card">
          <div className="pg-icon bad">!</div>
          <h2 id="pg-t">Interview terminated</h2>
          <p>
            You received {proctor.max} warnings and then broke the rules again, so this interview has
            ended. The recruiter can see a report of what happened.
          </p>
          <button className="pg-btn" onClick={() => onFinish("terminated")}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{css}</style>

      {proctored ? (
        <div className="pg-bar" role="status">
          <span><b>Proctored interview</b> · {session.job_title}, {session.company}</span>
          <span className="pg-strikes" aria-label={`${proctor.strikes} of ${proctor.max} warnings`}>
            Warnings
            {Array.from({ length: proctor.max }, (_, i) => <i key={i} className={i < proctor.strikes ? "on" : ""} />)}
          </span>
          <button className="pg-btn small" onClick={finish} disabled={finishing}>
            {finishing ? "Submitting…" : "Finish interview"}
          </button>
        </div>
      ) : (
        <button className="pg-back" onClick={() => navigate("/dashboard")}>← Dashboard</button>
      )}

      <div className={proctored ? "pg-body" : ""}>{children}</div>
      <CameraDock key={camKey} monitor onState={setCam} onViolation={proctor.send} />

      {reason && (
        <div className="pg-overlay" role="alertdialog" aria-labelledby="pg-r">
          <div className="pg-card">
            <div className="pg-icon bad">!</div>
            <h2 id="pg-r">{reason.title}</h2>
            <p>{reason.body}</p>
            {reason.action && <button className="pg-btn" onClick={reason.action[1]}>{reason.action[0]}</button>}
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- start screen: practice or proctored ---------- */
export default function ProctorGate({ children }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [mode, setMode] = useState("choose"); // choose | practice | running | done
  const [apps, setApps] = useState([]);
  const [jobId, setJobId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [session, setSession] = useState(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [aiProblem, setAiProblem] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/accounts/role/").then((me) => setUsername(me.username)).catch(() => {});
    api
      .get("/jobs/my-applications/")
      .then((list) => setApps(list.filter((a) => a.status !== "rejected")))
      .catch(() => setApps([]));
  }, []);

  const start = async (skipAI = false) => {
    setError("");
    setAiProblem("");
    setBusy(true);
    try {
      await checkCamera();
      if (!skipAI) {
        try {
          await loadDetector();
        } catch (err) {
          setAiProblem(
            /not found|manifest|JSON|Unexpected token/i.test(err.message)
              ? "The face-check model files were not found. Check that frontend/public/models contains the ssd_mobilenetv1_model files (the manifest and its shard files), then restart npm run dev."
              : `The AI face check could not start (${err.message}).`
          );
          return;
        }
      }

      const data = await api.post("/ai/proctor/start/", { job_id: Number(jobId) });
      if (skipAI) {
        // the recruiter's report will say the AI face check was not running
        await api.post(`/ai/proctor/${data.session_id}/event/`, { type: "monitor_off" }).catch(() => {});
      }
      await requestFullscreen();
      setSession(data);
      setMode("running");
    } catch (err) {
      setError(cameraError(err));
    } finally {
      setBusy(false);
    }
  };

  const startPractice = async () => {
    setError("");
    setBusy(true);
    try {
      await checkCamera();
      setMode("practice");
    } catch (err) {
      setError(cameraError(err));
    } finally {
      setBusy(false);
    }
  };

  if (mode === "practice") return <Shell session={null} onFinish={() => setMode("choose")}>{children}</Shell>;
  if (mode === "running")
    return (
      <Shell
        session={session}
        onFinish={(r) => {
          setResult(r);
          setMode("done");
        }}
      >
        {children}
      </Shell>
    );

  return (
    <div className="pg-overlay static">
      <style>{css}</style>
      <div className="pg-card wide">
        {mode === "done" ? (
          <>
            <div className={`pg-icon ${result === "terminated" ? "bad" : "ok"}`}>
              {result === "terminated" ? "!" : "✓"}
            </div>
            <h2>{result === "terminated" ? "Interview terminated" : "Interview submitted"}</h2>
            <p>
              {result === "terminated"
                ? "This interview ended after 3 warnings. The recruiter can see the report."
                : "Thank you. The recruiter can now see that you completed it."}
            </p>
            <button className="pg-btn" onClick={() => setMode("choose")}>Back</button>
          </>
        ) : (
          <>
            <div className="pg-top">
              <button className="pg-back static" onClick={() => navigate("/dashboard")}>
                ← Back to dashboard
              </button>
              {username && <span className="pg-user">Signed in as <b>{username}</b></span>}
            </div>
            <h2>Choose how to start</h2>
            <div className="pg-split">
              <section>
                <h3>Practice</h3>
                <p>The camera must be on, but nothing is recorded or shared with any recruiter and there are no penalties. Use it as often as you like.</p>
                <button className="pg-btn ghost" onClick={startPractice} disabled={busy}>
                  {busy ? "Checking camera…" : "Start practice"}
                </button>
              </section>

              <section>
                <h3>Proctored interview</h3>
                <p>An interview for a job you applied to. The recruiter sees a report.</p>

                {apps.length === 0 ? (
                  <p className="pg-muted">Apply for a job first to unlock this.</p>
                ) : (
                  <>
                    <label className="pg-field">
                      <span>Job</span>
                      <select value={jobId} onChange={(e) => setJobId(e.target.value)}>
                        <option value="">Select a job…</option>
                        {apps.map((a) => (
                          <option key={a.application_id} value={a.job_id}>
                            {a.job_title}, {a.company}
                          </option>
                        ))}
                      </select>
                    </label>

                    <ul className="pg-rules">
                      {RULES.map((r) => <li key={r}>{r}</li>)}
                    </ul>
                    <p className="pg-muted">
                      Only this page is monitored, and only while the interview runs. The AI checks the
                      camera inside your browser. Your video is never uploaded or saved.
                    </p>

                    <label className="pg-check">
                      <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                      <span>I understand these rules and agree to be monitored.</span>
                    </label>

                    <button className="pg-btn" onClick={() => start()} disabled={!jobId || !agreed || busy}>
                      {busy ? "Starting…" : "Start proctored interview"}
                    </button>
                  </>
                )}
              </section>
            </div>
            {error && <div className="pg-error" role="alert">{error}</div>}
            {aiProblem && (
              <div className="pg-error" role="alert">
                <p style={{ margin: "0 0 10px" }}>{aiProblem}</p>
                <button className="pg-btn ghost" onClick={() => start(true)} disabled={busy}>
                  Start without the AI face check
                </button>
                <p className="pg-muted" style={{ margin: "8px 0 0" }}>
                  The camera must still be on, and the tab and warning rules still apply. The recruiter will
                  see that the AI face check was not running.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const css = `
.pg-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;overflow:auto;
  background:rgba(6,7,26,.94);color:#EEF3EF;font-family:'Space Grotesk',Arial,sans-serif}
.pg-overlay.static{position:static;min-height:100vh;background:radial-gradient(900px 500px at 20% 0%,rgba(63,163,134,.25),#0D1410 70%)}
.pg-card{width:100%;max-width:440px;padding:32px;border-radius:24px;text-align:center;
  background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.03));border:1px solid rgba(160,200,180,.2)}
.pg-card.wide{max-width:900px;text-align:left}
.pg-card h2{margin:0 0 16px;font:300 28px 'Sora',sans-serif}
.pg-card h3{margin:0 0 6px;font:600 18px 'Sora',sans-serif}
.pg-card p{color:#A7B8AE;line-height:1.6}
.pg-split{display:grid;grid-template-columns:1fr 1.5fr;gap:20px}
.pg-split section{padding:22px;border-radius:18px;border:1px solid rgba(160,200,180,.16);background:rgba(9,16,12,.45)}
.pg-icon{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;margin:0 auto 14px;font:600 26px 'Sora',sans-serif}
.pg-icon.bad{background:rgba(255,92,120,.15);color:#ff8fa5;border:1px solid rgba(255,92,120,.5)}
.pg-icon.ok{background:rgba(77,255,176,.15);color:#4dffb0;border:1px solid rgba(77,255,176,.5)}
.pg-btn{padding:12px 22px;border:none;border-radius:99px;cursor:pointer;font:600 15px 'Space Grotesk',sans-serif;color:#08130E;
  background:linear-gradient(120deg,#3FA386,#E3B341);transition:filter .2s,transform .1s}
.pg-btn:hover:not(:disabled){filter:brightness(1.1)}
.pg-btn:disabled{opacity:.4;cursor:not-allowed}
.pg-btn.ghost{background:rgba(255,255,255,.08);color:#EEF3EF;border:1px solid rgba(160,200,180,.3)}
.pg-btn.small{padding:7px 16px;font-size:13px}
.pg-btn:focus-visible,.pg-warn button:focus-visible{outline:2px solid #E3B341;outline-offset:3px}
.pg-field{display:flex;flex-direction:column;gap:6px;margin:14px 0;font-size:14px;color:#A7B8AE}
.pg-field select{padding:12px;border-radius:10px;border:1px solid rgba(160,200,180,.25);background:#111B16;color:#EEF3EF;font:inherit}
.pg-rules{margin:0 0 10px;padding-left:20px;font-size:14px;line-height:1.7;color:#C3D1C8}
.pg-muted{font-size:13px;color:#93A79C}
.pg-check{display:flex;gap:10px;align-items:flex-start;margin:14px 0;font-size:14px;cursor:pointer}
.pg-check input{margin-top:3px;accent-color:#3FA386}
.pg-error{margin-top:16px;padding:12px 14px;border-radius:10px;background:rgba(255,92,92,.1);border:1px solid rgba(255,92,92,.4);color:#ffb4b4;font-size:14px}
.pg-bar{position:fixed;top:0;left:0;right:0;z-index:900;display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;
  padding:8px 20px;background:rgba(6,7,26,.92);border-bottom:1px solid rgba(160,200,180,.2);color:#EEF3EF;font:14px 'Space Grotesk',Arial,sans-serif;backdrop-filter:blur(10px)}
.pg-strikes{display:flex;align-items:center;gap:6px;color:#A7B8AE}
.pg-strikes i{width:12px;height:12px;border-radius:50%;border:1.5px solid #93A79C}
.pg-strikes i.on{background:#ff5c78;border-color:#ff5c78;box-shadow:0 0 10px #ff5c78}
.pg-warn{position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:900;max-width:min(640px,92vw);padding:12px 18px;border-radius:12px;
  background:rgba(255,92,120,.16);border:1px solid rgba(255,92,120,.55);color:#ffc2cd;font:14px 'Space Grotesk',Arial,sans-serif;text-align:center}
.pg-warn.soft{top:auto;bottom:18px;background:rgba(255,206,92,.14);border-color:rgba(255,206,92,.5);color:#ffe0a0}
.pg-warn button{margin-left:8px;padding:4px 12px;border-radius:99px;border:1px solid currentColor;background:none;color:inherit;cursor:pointer;font:inherit}
.pg-body{padding-top:48px}
.pg-back{position:fixed;top:14px;left:14px;z-index:900;padding:8px 14px;border-radius:99px;cursor:pointer;
  border:1px solid rgba(160,200,180,.3);background:rgba(6,7,26,.8);color:#EEF3EF;font:500 13px 'Space Grotesk',sans-serif;backdrop-filter:blur(8px)}
.pg-back.static{position:static;padding:0;border:none;background:none;color:#A7B8AE;backdrop-filter:none}
.pg-back:hover{color:#E3B341}
.pg-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.pg-user{font-size:13px;color:#93A79C}
.pg-user b{color:#EEF3EF}
@media (max-width:760px){.pg-split{grid-template-columns:1fr}}
`;
