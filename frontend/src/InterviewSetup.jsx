import { useEffect, useState } from "react";
import { api } from "./api";

const LEVELS = [
  ["fresher", "Fresher"],
  ["intermediate", "1 to 3 years"],
  ["experienced", "3+ years"],
];
const COUNTS = [5, 8, 10];

export default function InterviewSetup({ onStart }) {
  const [domains, setDomains] = useState([]);
  const [apps, setApps] = useState([]);
  const [domain, setDomain] = useState("");
  const [jobId, setJobId] = useState("");
  const [fromResume, setFromResume] = useState(false);
  const [level, setLevel] = useState("fresher");
  const [count, setCount] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/ai/domains/").then(setDomains).catch((e) => setError(e.message));
    api.get("/jobs/my-applications/").then(setApps).catch(() => setApps([]));
  }, []);

  const pickDomain = (key) => {
    setDomain(key);
    setJobId("");
    setFromResume(false);
  };
  const pickJob = (id) => {
    setJobId(id);
    if (id) {
      setDomain("");
      setFromResume(false);
    }
  };
  const pickResume = () => {
    setFromResume(true);
    setDomain("");
    setJobId("");
  };

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const body = fromResume
        ? { source: "resume", level, count }
        : jobId ? { job_id: Number(jobId), level, count } : { domain, level, count };
      onStart(await api.post("/ai/questions/", body));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="isu">
      <style>{css}</style>
      <div className="isu-card">
        <h1>Set up your interview</h1>
        <p className="isu-sub">Questions are prepared for the domain you choose.</p>

        <h2>1. Pick a domain</h2>
        <div className="isu-domains" role="radiogroup" aria-label="Domain">
          <button
            type="button"
            role="radio"
            aria-checked={fromResume}
            className={`isu-domain ${fromResume ? "on" : ""}`}
            onClick={pickResume}
          >
            <span aria-hidden="true">📄</span>
            From my resume (AI)
          </button>
          {domains.map((d) => (
            <button
              key={d.key}
              type="button"
              role="radio"
              aria-checked={domain === d.key}
              className={`isu-domain ${domain === d.key ? "on" : ""}`}
              onClick={() => pickDomain(d.key)}
            >
              <span aria-hidden="true">{d.icon}</span>
              {d.label}
            </button>
          ))}
        </div>

        {apps.length > 0 && (
          <label className="isu-field">
            <span>Or practise for a job you applied to</span>
            <select value={jobId} onChange={(e) => pickJob(e.target.value)}>
              <option value="">None</option>
              {apps.map((a) => (
                <option key={a.application_id} value={a.job_id}>
                  {a.job_title}, {a.company}
                </option>
              ))}
            </select>
          </label>
        )}

        <h2>2. Experience level</h2>
        <div className="isu-row">
          {LEVELS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`isu-pill ${level === value ? "on" : ""}`}
              onClick={() => setLevel(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <h2>3. Number of questions</h2>
        <div className="isu-row">
          {COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              className={`isu-pill ${count === n ? "on" : ""}`}
              onClick={() => setCount(n)}
            >
              {n}
            </button>
          ))}
        </div>

        {error && <div className="isu-error" role="alert">{error}</div>}

        <button className="isu-start" onClick={start} disabled={busy || (!domain && !jobId && !fromResume)}>
          {busy ? "Preparing your questions…" : "Start interview"}
        </button>
      </div>
    </div>
  );
}

const css = `
.isu{min-height:100vh;display:grid;place-items:center;padding:60px 16px 30px;color:#EEF3EF;font-family:'Space Grotesk',Arial,sans-serif;
  background:radial-gradient(900px 500px at 15% 0%,rgba(63,163,134,.28),transparent 70%),radial-gradient(700px 500px at 90% 100%,rgba(227,179,65,.18),transparent 70%),#0D1410}
.isu *{box-sizing:border-box}
.isu-card{width:100%;max-width:760px;padding:34px;border-radius:26px;border:1px solid rgba(160,200,180,.18);
  background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.025));backdrop-filter:blur(20px)}
.isu h1{margin:0 0 4px;font:300 30px 'Sora',sans-serif}
.isu-sub{margin:0 0 8px;color:#93A79C}
.isu h2{margin:26px 0 12px;font:600 15px 'Space Grotesk',sans-serif;color:#C3D1C8}
.isu-domains{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.isu-domain{display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;cursor:pointer;text-align:left;
  border:1px solid rgba(160,200,180,.2);background:rgba(255,255,255,.04);color:#EEF3EF;font:500 15px 'Space Grotesk',sans-serif;transition:.2s}
.isu-domain span{font-size:22px}
.isu-domain:hover{background:rgba(255,255,255,.09)}
.isu-domain.on{border-color:#E3B341;background:rgba(227,179,65,.1);box-shadow:0 0 0 3px rgba(227,179,65,.12)}
.isu-field{display:flex;flex-direction:column;gap:6px;margin-top:16px;font-size:14px;color:#93A79C}
.isu-field select{padding:12px;border-radius:10px;border:1px solid rgba(160,200,180,.25);background:#111B16;color:#EEF3EF;font:inherit}
.isu-row{display:flex;gap:10px;flex-wrap:wrap}
.isu-pill{padding:10px 20px;border-radius:99px;cursor:pointer;border:1px solid rgba(160,200,180,.25);background:rgba(255,255,255,.05);color:#EEF3EF;font:500 14px 'Space Grotesk',sans-serif;transition:.2s}
.isu-pill.on{border-color:transparent;background:linear-gradient(120deg,#3FA386,#E3B341);color:#08130E;font-weight:600}
.isu-start{width:100%;margin-top:30px;padding:15px;border:none;border-radius:99px;cursor:pointer;font:600 16px 'Space Grotesk',sans-serif;
  color:#08130E;background:linear-gradient(120deg,#3FA386,#E3B341);box-shadow:0 10px 34px rgba(63,163,134,.4)}
.isu-start:disabled{opacity:.4;cursor:not-allowed;box-shadow:none}
.isu-error{margin-top:18px;padding:12px 14px;border-radius:10px;background:rgba(255,92,92,.1);border:1px solid rgba(255,92,92,.4);color:#ffb4b4;font-size:14px}
.isu-domain:focus-visible,.isu-pill:focus-visible,.isu-start:focus-visible{outline:2px solid #E3B341;outline-offset:3px}
`;
