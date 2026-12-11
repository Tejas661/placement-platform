import { useEffect, useState } from "react";
import { api } from "./api";
import { roomCss } from "./interviewRoomStyle";

const LEVELS = [["fresher", "Fresher"], ["intermediate", "1 to 3 years"], ["experienced", "3+ years"]];
const COUNTS = [5, 8, 10];

// Step 1: which round? Step 2: what is it about? Then Ananya starts the interview.
export default function InterviewerSetup({ onStart, onClassic }) {
  const [round, setRound] = useState(null);
  const [domains, setDomains] = useState([]);
  const [apps, setApps] = useState([]);
  const [topic, setTopic] = useState(""); // a domain key, "resume", or ""
  const [jobId, setJobId] = useState("");
  const [level, setLevel] = useState("fresher");
  const [count, setCount] = useState(8);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/ai/domains/").then(setDomains).catch(() => setDomains([]));
    api.get("/jobs/my-applications/").then(setApps).catch(() => setApps([]));
  }, []);

  const choose = (r) => {
    setRound(r);
    setError("");
  };

  const start = () => {
    const job = apps.find((a) => String(a.job_id) === String(jobId));
    let request;
    let label;
    if (round === "hr") {
      request = jobId ? { job_id: Number(jobId) } : {};
      label = job ? `${job.job_title}, ${job.company}` : "General HR";
    } else if (jobId) {
      request = { job_id: Number(jobId) };
      label = job.job_title;
    } else if (topic === "resume") {
      request = { source: "resume" };
      label = "Your resume";
    } else if (topic) {
      request = { domain: topic };
      label = domains.find((d) => d.key === topic)?.label || topic;
    } else {
      setError("Choose a topic, a job or your resume first.");
      return;
    }
    onStart({ round, level, total: count, request, label });
  };

  return (
    <div className="air">
      <style>{roomCss}</style>
      <div className="ais">
        <p className="air-qno" style={{ marginTop: 18 }}>AI mock interview</p>

        {!round && (
          <>
            <h1>Which interview do you want to give?</h1>
            <p className="ais-sub">Ananya, your AI interviewer, will ask the questions in her own voice, one at a time. Each new question depends on how you answered the last one.</p>
            <div className="ais-rounds">
              <button className="ais-round" onClick={() => choose("technical")}>
                <span className="ic">💡</span><b>Knowledge round</b>
                <span className="d">Technical questions on your field, a job you applied to, or your own resume. If you answer thinly she digs deeper.</span>
              </button>
              <button className="ais-round" onClick={() => choose("hr")}>
                <span className="ic">🤝</span><b>HR round</b>
                <span className="d">Personal and behavioural questions: yourself, strengths, teamwork, why you want the job. She has read your resume.</span>
              </button>
            </div>
            <button className="ais-link" onClick={onClassic}>Prefer the classic list of questions? Switch to classic mode</button>
          </>
        )}

        {round && (
          <>
            <button className="ais-back" onClick={() => setRound(null)}>← Change round</button>
            <h1>{round === "hr" ? "HR round" : "Knowledge round"}</h1>

            {round === "technical" && (
              <>
                <h2>1. What should she ask about?</h2>
                <div className="ais-chips">
                  {domains.filter((d) => d.key !== "hr").map((d) => (
                    <button key={d.key} className={`ais-chip ${topic === d.key && !jobId ? "on" : ""}`}
                      onClick={() => { setTopic(d.key); setJobId(""); }}>{d.icon} {d.label}</button>
                  ))}
                  <button className={`ais-chip ${topic === "resume" && !jobId ? "on" : ""}`}
                    onClick={() => { setTopic("resume"); setJobId(""); }}>📄 My resume</button>
                </div>
              </>
            )}

            {apps.length > 0 && (
              <>
                <h2>{round === "hr" ? "1. Practise for a company (optional)" : "Or practise for a job you applied to"}</h2>
                <select value={jobId} onChange={(e) => { setJobId(e.target.value); if (e.target.value) setTopic(""); }}
                  aria-label="Job you applied to">
                  <option value="">{round === "hr" ? "General HR round" : "None"}</option>
                  {apps.map((a) => <option key={a.application_id} value={a.job_id}>{a.job_title}, {a.company}</option>)}
                </select>
              </>
            )}

            <h2>{round === "technical" || apps.length > 0 ? "2." : "1."} Your experience level</h2>
            <div className="ais-chips">
              {LEVELS.map(([k, l]) => <button key={k} className={`ais-chip ${level === k ? "on" : ""}`} onClick={() => setLevel(k)}>{l}</button>)}
            </div>

            <h2>{round === "technical" || apps.length > 0 ? "3." : "2."} How many questions?</h2>
            <div className="ais-chips">
              {COUNTS.map((n) => <button key={n} className={`ais-chip ${count === n ? "on" : ""}`} onClick={() => setCount(n)}>{n} questions</button>)}
            </div>

            {error && <div className="air-err" role="alert">{error}</div>}
            <div className="air-row" style={{ marginTop: 28 }}>
              <button className="air-btn primary" onClick={start}>Start interview with Ananya →</button>
            </div>
            <p className="air-hint">Turn your sound on. Use Chrome or Edge for the best voice, and allow the microphone to answer by speaking.</p>
          </>
        )}
      </div>
    </div>
  );
}
