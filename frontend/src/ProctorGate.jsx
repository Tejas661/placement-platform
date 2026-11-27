import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api";
import { useProctor } from "./useProctor";

const RULES = [
  "Leaving this tab or window for more than 2 seconds is a warning.",
  "Exiting full-screen mode is a warning.",
  "Pasting is blocked and counts as a warning.",
  "Copying, right-clicking and losing internet are written in the report, but are not warnings.",
  "After 3 warnings the interview ends at once. It cannot be taken again.",
];

const exitFullscreen = () => document.fullscreenElement && document.exitFullscreen?.().catch(() => {});

/* ---------- shown while the interview is running ---------- */
function Running({ session, onFinish, children }) {
  const proctor = useProctor(session.session_id, true);
  const [finishing, setFinishing] = useState(false);
  const terminated = proctor.status === "terminated";
  const fullscreenOff = !document.fullscreenElement;

  useEffect(() => {
    if (terminated) exitFullscreen();
  }, [terminated]);

  const finish = async () => {
    setFinishing(true);
    try {
      await api.post(`/ai/proctor/${session.session_id}/finish/`);
    } catch {
      /* the server already ended it */
    }
    exitFullscreen();
    onFinish(proctor.status === "terminated" ? "terminated" : "completed");
  };

  if (terminated) {
    return (
      <div className="pg-overlay" role="alertdialog" aria-labelledby="pg-t">
        <style>{css}</style>
        <div className="pg-card">
          <div className="pg-icon bad">!</div>
          <h2 id="pg-t">Interview terminated</h2>
          <p>
            You received {proctor.max} warnings, so this interview has ended. The recruiter can see
            a report of what happened.
          </p>
          <button className="pg-btn" onClick={() => onFinish("terminated")}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{css}</style>
      <div className="pg-bar" role="status">
        <span>
          <b>Proctored interview</b> · {session.job_title}, {session.company}
        </span>
        <span className="pg-strikes" aria-label={`${proctor.strikes} of ${proctor.max} warnings`}>
          Warnings
          {Array.from({ length: proctor.max }, (_, i) => (
            <i key={i} className={i < proctor.strikes ? "on" : ""} />
          ))}
        </span>
        <button className="pg-btn small" onClick={finish} disabled={finishing}>
          {finishing ? "Submitting…" : "Finish interview"}
        </button>
      </div>

      {proctor.message && proctor.strikes > 0 && (
        <div className="pg-warn" role="alert">{proctor.message}</div>
      )}
      {fullscreenOff && (
        <div className="pg-warn soft">
          Full-screen is off.{" "}
          <button onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>
            Return to full screen
          </button>
        </div>
      )}

      <div className="pg-body">{children}</div>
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
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/accounts/role/").then((me) => setUsername(me.username)).catch(() => {});
    api
      .get("/jobs/my-applications/")
      .then((list) => setApps(list.filter((a) => a.status !== "rejected")))
      .catch(() => setApps([]));
  }, []);

  const start = async () => {
    setError("");
    setBusy(true);
    try {
      // ask for camera and microphone now, so no permission pop-up appears mid-interview
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.getTracks().forEach((t) => t.stop());

      const data = await api.post("/ai/proctor/start/", { job_id: Number(jobId) });
      await document.documentElement.requestFullscreen?.().catch(() => {});
      setSession(data);
      setMode("running");
    } catch (err) {
      setError(
        err.name === "NotAllowedError" || err.name === "NotFoundError"
          ? "A working camera and microphone are required. Allow access and try again."
          : err.message
      );
    } finally {
      setBusy(false);
    }
  };

  if (mode === "practice")
    return (
      <>
        <style>{css}</style>
        <button className="pg-back" onClick={() => navigate("/dashboard")}>← Dashboard</button>
        {children}
      </>
    );
  if (mode === "running")
    return (
      <Running
        session={session}
        onFinish={(r) => {
          setResult(r);
          setMode("done");
        }}
      >
        {children}
      </Running>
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
                <p>No monitoring and nothing is shared with any recruiter. Use it as often as you like.</p>
                <button className="pg-btn ghost" onClick={() => setMode("practice")}>
                  Start practice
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
                      Only this page is monitored, and only while the interview runs. Your camera video
                      is not uploaded.
                    </p>

                    <label className="pg-check">
                      <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                      <span>I understand these rules and agree to be monitored.</span>
                    </label>

                    <button className="pg-btn" onClick={start} disabled={!jobId || !agreed || busy}>
                      {busy ? "Starting…" : "Start proctored interview"}
                    </button>
                  </>
                )}
              </section>
            </div>
            {error && <div className="pg-error" role="alert">{error}</div>}
          </>
        )}
      </div>
    </div>
  );
}

const css = `
.pg-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;overflow:auto;
  background:rgba(6,7,26,.94);color:#eef0ff;font-family:'Space Grotesk',Arial,sans-serif}
.pg-overlay.static{position:static;min-height:100vh;background:radial-gradient(900px 500px at 20% 0%,rgba(139,92,255,.25),#06071a 70%)}
.pg-card{width:100%;max-width:440px;padding:32px;border-radius:24px;text-align:center;
  background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.03));border:1px solid rgba(150,165,255,.2)}
.pg-card.wide{max-width:900px;text-align:left}
.pg-card h2{margin:0 0 16px;font:300 28px 'Sora',sans-serif}
.pg-card h3{margin:0 0 6px;font:600 18px 'Sora',sans-serif}
.pg-card p{color:#aab0dc;line-height:1.6}
.pg-split{display:grid;grid-template-columns:1fr 1.5fr;gap:20px}
.pg-split section{padding:22px;border-radius:18px;border:1px solid rgba(150,165,255,.16);background:rgba(4,5,22,.45)}
.pg-icon{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;margin:0 auto 14px;font:600 26px 'Sora',sans-serif}
.pg-icon.bad{background:rgba(255,92,120,.15);color:#ff8fa5;border:1px solid rgba(255,92,120,.5)}
.pg-icon.ok{background:rgba(77,255,176,.15);color:#4dffb0;border:1px solid rgba(77,255,176,.5)}
.pg-btn{padding:12px 22px;border:none;border-radius:99px;cursor:pointer;font:600 15px 'Space Grotesk',sans-serif;color:#050720;
  background:linear-gradient(120deg,#8b5cff,#38e1ff);transition:filter .2s,transform .1s}
.pg-btn:hover:not(:disabled){filter:brightness(1.1)}
.pg-btn:disabled{opacity:.4;cursor:not-allowed}
.pg-btn.ghost{background:rgba(255,255,255,.08);color:#eef0ff;border:1px solid rgba(150,165,255,.3)}
.pg-btn.small{padding:7px 16px;font-size:13px}
.pg-btn:focus-visible,.pg-warn button:focus-visible{outline:2px solid #38e1ff;outline-offset:3px}
.pg-field{display:flex;flex-direction:column;gap:6px;margin:14px 0;font-size:14px;color:#aab0dc}
.pg-field select{padding:12px;border-radius:10px;border:1px solid rgba(150,165,255,.25);background:#0c0f2b;color:#eef0ff;font:inherit}
.pg-rules{margin:0 0 10px;padding-left:20px;font-size:14px;line-height:1.7;color:#c4c9ec}
.pg-muted{font-size:13px;color:#8e96cc}
.pg-check{display:flex;gap:10px;align-items:flex-start;margin:14px 0;font-size:14px;cursor:pointer}
.pg-check input{margin-top:3px;accent-color:#8b5cff}
.pg-error{margin-top:16px;padding:12px 14px;border-radius:10px;background:rgba(255,92,92,.1);border:1px solid rgba(255,92,92,.4);color:#ffb4b4;font-size:14px}
.pg-bar{position:fixed;top:0;left:0;right:0;z-index:900;display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;
  padding:8px 20px;background:rgba(6,7,26,.92);border-bottom:1px solid rgba(150,165,255,.2);color:#eef0ff;font:14px 'Space Grotesk',Arial,sans-serif;backdrop-filter:blur(10px)}
.pg-strikes{display:flex;align-items:center;gap:6px;color:#aab0dc}
.pg-strikes i{width:12px;height:12px;border-radius:50%;border:1.5px solid #8e96cc}
.pg-strikes i.on{background:#ff5c78;border-color:#ff5c78;box-shadow:0 0 10px #ff5c78}
.pg-warn{position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:900;max-width:min(640px,92vw);padding:12px 18px;border-radius:12px;
  background:rgba(255,92,120,.16);border:1px solid rgba(255,92,120,.55);color:#ffc2cd;font:14px 'Space Grotesk',Arial,sans-serif;text-align:center}
.pg-warn.soft{top:auto;bottom:18px;background:rgba(255,206,92,.14);border-color:rgba(255,206,92,.5);color:#ffe0a0}
.pg-warn button{margin-left:8px;padding:4px 12px;border-radius:99px;border:1px solid currentColor;background:none;color:inherit;cursor:pointer;font:inherit}
.pg-body{padding-top:48px}
.pg-back{position:fixed;top:14px;left:14px;z-index:900;padding:8px 14px;border-radius:99px;cursor:pointer;
  border:1px solid rgba(150,165,255,.3);background:rgba(6,7,26,.8);color:#eef0ff;font:500 13px 'Space Grotesk',sans-serif;backdrop-filter:blur(8px)}
.pg-back.static{position:static;padding:0;border:none;background:none;color:#aab0dc;backdrop-filter:none}
.pg-back:hover{color:#38e1ff}
.pg-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.pg-user{font-size:13px;color:#8e96cc}
.pg-user b{color:#eef0ff}
@media (max-width:760px){.pg-split{grid-template-columns:1fr}}
`;
