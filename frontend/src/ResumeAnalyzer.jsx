import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "./api";

const verdict = (n) =>
  n >= 80 ? ["Excellent", "#4ade80"] : n >= 60 ? ["Good", "#F2B84B"] : n >= 40 ? ["Needs work", "#fb923c"] : ["Weak", "#f87171"];

function Ring({ value }) {
  const [label, color] = verdict(value);
  const R = 52;
  const C = 2 * Math.PI * R;
  return (
    <div className="ra-ring" role="img" aria-label={`ATS score ${value} out of 100, ${label}`}>
      <svg viewBox="0 0 130 130">
        <circle cx="65" cy="65" r={R} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="10" />
        <circle cx="65" cy="65" r={R} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C - (C * value) / 100} transform="rotate(-90 65 65)"
          style={{ transition: "stroke-dashoffset .8s" }} />
      </svg>
      <div><b>{value}</b><span>/100</span></div>
      <em style={{ color }}>{label}</em>
    </div>
  );
}

const Chips = ({ items, tone }) =>
  items.length ? (
    <div className="ra-chips">{items.map((s) => <span key={s} className={`ra-chip ${tone}`}>{s}</span>)}</div>
  ) : null;

export default function ResumeAnalyzer() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [target, setTarget] = useState("none"); // none | job | paste
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [jd, setJd] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get("/jobs/").then(setJobs).catch(() => setJobs([]));
  }, []);

  const pick = (f) => {
    setError("");
    setResult(null);
    if (!f) return;
    if (f.type !== "application/pdf") return setError("Please upload a PDF resume.");
    if (f.size > 5 * 1024 * 1024) return setError("The file is larger than 5 MB.");
    setFile(f);
  };

  const analyze = async () => {
    if (!file) return setError("Please choose a PDF resume first.");
    if (target === "job" && !jobId) return setError("Select a job, or switch to 'No target'.");
    if (target === "paste" && jd.trim().length < 30) return setError("Paste the job description first.");

    const body = new FormData();
    body.append("resume", file);
    if (target === "job") body.append("job_id", jobId);
    if (target === "paste") body.append("job_description", jd);

    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api.post("/ai/analyze-resume/", body));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const r = result;
  const review = r?.ai_review;
  const match = r?.job_match;

  return (
    <div className="ra">
      <style>{css}</style>
      <div className="ra-wrap">
        <Link to="/dashboard" className="ra-back">← Back to dashboard</Link>
        <p className="ra-eyebrow">AI powered</p>
        <h1>Resume Analyzer</h1>
        <p className="ra-sub">Get an ATS score, specific feedback on your own resume, and see how well it fits a job.</p>

        <div
          className={`ra-drop ${drag ? "on" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
          onClick={() => inputRef.current?.click()}
          role="button" tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        >
          <input ref={inputRef} type="file" accept="application/pdf" hidden onChange={(e) => pick(e.target.files[0])} />
          <span aria-hidden="true">📄</span>
          <b>{file ? file.name : "Drop your resume here or click to choose"}</b>
          <small>{file ? `${(file.size / 1024).toFixed(0)} KB, PDF` : "PDF only, up to 5 MB"}</small>
        </div>

        <h2>Compare with a job (optional)</h2>
        <div className="ra-tabs" role="tablist">
          {[["none", "No target"], ["job", "A job on the platform"], ["paste", "Paste a job description"]].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={target === k} className={target === k ? "on" : ""} onClick={() => setTarget(k)}>{l}</button>
          ))}
        </div>
        {target === "job" && (
          <select className="ra-input" value={jobId} onChange={(e) => setJobId(e.target.value)} aria-label="Job">
            <option value="">Select a job…</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}, {j.company}</option>)}
          </select>
        )}
        {target === "paste" && (
          <textarea className="ra-input" rows={6} value={jd} onChange={(e) => setJd(e.target.value)}
            placeholder="Paste the job description here…" aria-label="Job description" />
        )}

        {error && <div className="ra-error" role="alert">{error}</div>}
        <button className="ra-go" onClick={analyze} disabled={busy}>{busy ? "Analyzing your resume…" : "Analyze resume →"}</button>

        {r && (
          <div className="ra-result">
            <section className="ra-card ra-top">
              <Ring value={r.ats_score} />
              <div>
                <h3>ATS score</h3>
                <p className="ra-muted">How easily an applicant tracking system can read and rank your resume. It is calculated from the 5 checks below.</p>
                {review?.domain && <p><b>Best suited for:</b> {review.domain}</p>}
                {review?.summary && <p>{review.summary}</p>}
              </div>
            </section>

            <section className="ra-card">
              <h3>Score breakdown</h3>
              {r.ats_breakdown.map((b) => (
                <div key={b.name} className="ra-row">
                  <div><span>{b.name}</span><span>{b.earned}/{b.max}</span></div>
                  <div className="ra-bar"><i style={{ width: `${(b.earned / b.max) * 100}%` }} /></div>
                  <small className="ra-muted">{b.note}</small>
                </div>
              ))}
            </section>

            {match && (
              <section className="ra-card">
                <h3>Match with: {match.title}</h3>
                <div className="ra-matchnums">
                  {match.match_percentage !== null && <div><b>{Math.round(match.match_percentage)}%</b><span>skills matched</span></div>}
                  {match.ai_fit !== null && <div><b>{match.ai_fit}%</b><span>AI overall fit</span></div>}
                </div>
                {match.ai_note && <p>{match.ai_note}</p>}
                {match.matched_skills.length > 0 && <><h4>You have</h4><Chips items={match.matched_skills} tone="good" /></>}
                {match.missing_skills.length > 0 && <><h4>Missing from your resume</h4><Chips items={match.missing_skills} tone="bad" /></>}
                {review?.missing_keywords?.length > 0 && <><h4>Keywords to add</h4><Chips items={review.missing_keywords} tone="warn" /></>}
              </section>
            )}

            {review && (
              <section className="ra-card">
                <h3>AI review of your resume</h3>
                <div className="ra-two">
                  <div><h4>What works</h4><ul>{review.strengths.map((t) => <li key={t}>{t}</li>)}</ul></div>
                  <div><h4>What to fix</h4><ul>{review.weaknesses.map((t) => <li key={t}>{t}</li>)}</ul></div>
                </div>
                {review.rewrites.length > 0 && (
                  <>
                    <h4>Stronger ways to write your lines</h4>
                    {review.rewrites.map((w) => (
                      <div key={w.original} className="ra-rewrite">
                        <p className="was">{w.original}</p>
                        <p className="now">{w.improved}</p>
                      </div>
                    ))}
                    <small className="ra-muted">[X] means add your real number. Only write what is true.</small>
                  </>
                )}
              </section>
            )}
            {r.ai_error && <div className="ra-note">{r.ai_error}</div>}

            {r.suggestions.length > 0 && (
              <section className="ra-card">
                <h3>Quick fixes for the ATS score</h3>
                <ul>{r.suggestions.map((t) => <li key={t}>{t}</li>)}</ul>
              </section>
            )}

            <section className="ra-card">
              <h3>Skills we found</h3>
              {r.nlp.skills.length ? <Chips items={r.nlp.skills} tone="good" /> : <p className="ra-muted">No technical skills detected.</p>}
              <h4>What we read from your PDF</h4>
              <p className="ra-muted">{r.word_count} words read. If this looks wrong, the PDF may be an image or use unusual fonts.</p>
              <details><summary>Show the text we read</summary><pre>{r.preview}{r.text.length > 400 ? "…" : ""}</pre></details>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

const css = `
.ra{min-height:100vh;background:#0A0F1E;color:#EDF1F8;font-family:Inter,sans-serif;padding:40px 20px 80px}
.ra *{box-sizing:border-box}
.ra-wrap{max-width:900px;margin:0 auto}
.ra-back{color:#8792A6;text-decoration:none;font-size:14px}
.ra-eyebrow{margin:36px 0 6px;color:#F2B84B;font:500 12px 'JetBrains Mono',monospace;letter-spacing:.14em;text-transform:uppercase}
.ra h1{margin:0 0 8px;font:600 40px Sora,Inter,sans-serif}
.ra h2{margin:34px 0 12px;font-size:16px;color:#c7cfdd}
.ra h3{margin:0 0 12px;font:600 18px Sora,Inter,sans-serif}
.ra h4{margin:16px 0 8px;font-size:14px;color:#c7cfdd}
.ra-sub,.ra-muted{color:#8792A6}
.ra-sub{margin:0 0 26px}
.ra-drop{display:grid;justify-items:center;gap:6px;padding:40px 20px;border:2px dashed #2b3750;border-radius:18px;background:#101830;cursor:pointer;text-align:center;transition:.2s}
.ra-drop:hover,.ra-drop.on{border-color:#F2B84B;background:#141d38}
.ra-drop span{font-size:38px}
.ra-drop small{color:#8792A6}
.ra-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.ra-tabs button{padding:9px 16px;border-radius:99px;border:1px solid #2b3750;background:none;color:#c7cfdd;cursor:pointer;font:inherit;font-size:14px}
.ra-tabs button.on{background:#F2B84B;border-color:#F2B84B;color:#111827;font-weight:600}
.ra-input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid #2b3750;background:#0f1730;color:#EDF1F8;font:inherit;font-size:15px}
.ra-error{margin-top:18px;padding:14px 16px;border-radius:12px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.4);color:#fca5a5}
.ra-note{margin-top:14px;padding:12px 16px;border-radius:12px;background:rgba(242,184,75,.1);border:1px solid rgba(242,184,75,.4);color:#f5d68f;font-size:14px}
.ra-go{width:100%;margin-top:22px;padding:16px;border:none;border-radius:14px;cursor:pointer;font:600 16px Inter,sans-serif;color:#111827;background:linear-gradient(135deg,#F2B84B,#d99a2b)}
.ra-go:disabled{opacity:.6;cursor:wait}
.ra-go:focus-visible,.ra-drop:focus-visible,.ra-tabs button:focus-visible{outline:2px solid #F2B84B;outline-offset:3px}
.ra-result{display:grid;gap:18px;margin-top:34px}
.ra-card{padding:24px;border-radius:18px;background:#101830;border:1px solid #1f2a45}
.ra-top{display:flex;gap:26px;align-items:center;flex-wrap:wrap}
.ra-top>div:last-child{flex:1 1 280px}
.ra-ring{position:relative;width:150px;height:150px;display:grid;place-items:center}
.ra-ring svg{position:absolute;inset:0;width:100%;height:100%}
.ra-ring div{text-align:center;line-height:1}
.ra-ring b{font:600 40px Sora,sans-serif}
.ra-ring span{color:#8792A6}
.ra-ring em{position:absolute;bottom:22px;font:600 12px Inter;font-style:normal}
.ra-row{margin:14px 0}
.ra-row>div:first-child{display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px}
.ra-bar{height:7px;border-radius:7px;background:rgba(255,255,255,.08);overflow:hidden}
.ra-bar i{display:block;height:100%;background:linear-gradient(90deg,#F2B84B,#4ade80)}
.ra-row small{display:block;margin-top:4px;font-size:12px}
.ra-matchnums{display:flex;gap:30px;margin-bottom:8px}
.ra-matchnums b{display:block;font:600 34px Sora,sans-serif;color:#F2B84B}
.ra-matchnums span{color:#8792A6;font-size:13px}
.ra-chips{display:flex;flex-wrap:wrap;gap:8px}
.ra-chip{padding:5px 12px;border-radius:99px;font-size:13px;border:1px solid}
.ra-chip.good{color:#4ade80;border-color:rgba(74,222,128,.4);background:rgba(74,222,128,.08)}
.ra-chip.bad{color:#fca5a5;border-color:rgba(248,113,113,.4);background:rgba(248,113,113,.08)}
.ra-chip.warn{color:#f5d68f;border-color:rgba(242,184,75,.4);background:rgba(242,184,75,.08)}
.ra-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}
.ra ul{margin:0;padding-left:20px;line-height:1.7;color:#c7cfdd;font-size:14px}
.ra-rewrite{margin:10px 0;padding:14px;border-radius:12px;background:#0b1226;font-size:14px;line-height:1.6}
.ra-rewrite p{margin:0}
.ra-rewrite .was{color:#fca5a5;text-decoration:line-through}
.ra-rewrite .now{color:#86efac;margin-top:6px}
.ra details{margin-top:8px;color:#8792A6;font-size:14px}
.ra pre{white-space:pre-wrap;margin:10px 0 0;padding:14px;border-radius:12px;background:#0b1226;color:#c7cfdd;font:13px/1.6 'JetBrains Mono',monospace}
@media (max-width:600px){.ra h1{font-size:30px}}
`;
