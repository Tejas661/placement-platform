import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api";

const VERDICT = {
  shortlist: ["Likely to be shortlisted", "good"],
  maybe: ["On the fence", "warn"],
  reject: ["Likely to be rejected", "bad"],
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function draftText(t) {
  const parts = [t.headline, "", "SUMMARY", t.summary];
  if (t.skills_order.length) parts.push("", "SKILLS", t.skills_order.join(", "));
  if (t.bullets.length) parts.push("", "IMPROVED LINES", ...t.bullets.map((b) => `- ${b.improved}`));
  return parts.join("\n");
}

function printDraft(t) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  document.body.appendChild(frame);
  frame.contentDocument.write(`<!doctype html><title>${esc(t.headline)}</title>
    <body style="font:14px/1.6 Arial,sans-serif;max-width:700px;margin:40px auto;color:#111">
    <h1 style="margin:0 0 6px">${esc(t.headline)}</h1><p>${esc(t.summary)}</p>
    ${t.skills_order.length ? `<h3>Skills</h3><p>${esc(t.skills_order.join(" · "))}</p>` : ""}
    ${t.bullets.length ? `<h3>Improved lines</h3><ul>${t.bullets.map((b) => `<li>${esc(b.improved)}</li>`).join("")}</ul>` : ""}</body>`);
  frame.contentDocument.close();
  frame.contentWindow.focus();
  frame.contentWindow.print();
  setTimeout(() => frame.remove(), 2000);
}

export default function ResumeStudio({ scanId, target }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setData(await api.post("/ai/resume-studio/", { scan_id: scanId, ...target }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(draftText(data.tailored));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const v = data?.recruiter_view;
  const [verdictText, tone] = v ? VERDICT[v.verdict] : [];

  return (
    <section className="rs">
      <style>{css}</style>
      <div className="rs-head">
        <div>
          <p className="rs-tag">AI Resume Studio</p>
          <h3>See your resume the way a recruiter does</h3>
          <p className="rs-muted">
            Get a recruiter's honest verdict, the exact keywords you are missing{target.job_id || target.job_description ? " for this job" : ""},
            a version rewritten for the job, and the questions an interviewer will ask you.
          </p>
        </div>
        <button className="rs-go" onClick={run} disabled={busy}>{busy ? "Reading like a recruiter…" : data ? "Run again" : "Run the Studio"}</button>
      </div>

      {error && <div className="rs-error" role="alert">{error}</div>}

      {data && (
        <div className="rs-body">
          <div className={`rs-verdict ${tone}`}>
            <b>{verdictText}</b>
            <p>{v.first_impression}</p>
          </div>

          <div className="rs-two">
            <div><h4>What a recruiter likes</h4><ul>{v.strong_signals.map((t) => <li key={t}>{t}</li>)}</ul></div>
            <div><h4>What makes them hesitate</h4><ul className="flags">{v.red_flags.map((t) => <li key={t}>{t}</li>)}</ul></div>
          </div>

          {data.coverage && (
            <div className="rs-card">
              <div className="rs-row"><h4>Keyword coverage for {data.target}</h4><b className="rs-pct">{data.coverage.percent}%</b></div>
              <div className="rs-bar"><i style={{ width: `${data.coverage.percent}%` }} /></div>
              <p className="rs-muted">Checked against the real text of your resume.</p>
              <div className="rs-chips">
                {data.coverage.present.map((k) => <span key={k} className="rs-chip good">✓ {k}</span>)}
                {data.coverage.missing.map((k) => <span key={k} className="rs-chip bad">✗ {k}</span>)}
              </div>
            </div>
          )}

          {v.questions_to_expect.length > 0 && (
            <div className="rs-card">
              <h4>Questions an interviewer will ask about this resume</h4>
              <ol>{v.questions_to_expect.map((q) => <li key={q}>{q}</li>)}</ol>
              <button className="rs-ghost" onClick={() => navigate("/mock-interview")}>Practise them in a mock interview →</button>
            </div>
          )}

          <div className="rs-card">
            <div className="rs-row">
              <h4>Your resume, rewritten{data.target ? ` for ${data.target}` : ""}</h4>
              <div className="rs-actions">
                <button className="rs-ghost" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
                <button className="rs-ghost" onClick={() => printDraft(data.tailored)}>Print / Save as PDF</button>
              </div>
            </div>
            <p className="rs-headline">{data.tailored.headline}</p>
            <p>{data.tailored.summary}</p>
            {data.tailored.skills_order.length > 0 && (
              <div className="rs-chips">{data.tailored.skills_order.map((s) => <span key={s} className="rs-chip">{s}</span>)}</div>
            )}
            {data.tailored.bullets.map((b) => (
              <div key={b.original} className="rs-pair">
                <p className="was">{b.original}</p>
                <p className="now">{b.improved}</p>
              </div>
            ))}
            <p className="rs-muted">
              Every line above comes from your own resume. Replace [X] with your real number, and only keep what is true.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

const css = `
.rs{margin-top:6px;padding:26px;border-radius:18px;background:#15201B;color:#E8EFEA}
.rs *{box-sizing:border-box}
.rs-head{display:flex;gap:20px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}
.rs-head>div{flex:1 1 360px}
.rs-tag{margin:0 0 6px;color:#6FD0B0;font:600 12px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase}
.rs h3{margin:0 0 8px;font:700 22px Sora,Inter,sans-serif;color:#fff}
.rs h4{margin:0 0 10px;font:600 15px Inter,sans-serif;color:#fff}
.rs-muted{color:#9DB2A7;font-size:14px;line-height:1.6;margin:6px 0}
.rs-go{padding:13px 22px;border:none;border-radius:12px;cursor:pointer;background:#3FA386;color:#08130E;font:700 15px Inter,sans-serif}
.rs-go:disabled{opacity:.6;cursor:wait}
.rs-error{margin-top:16px;padding:12px 14px;border-radius:10px;background:#3A1D1A;color:#FFB4A8}
.rs-body{display:grid;gap:16px;margin-top:22px}
.rs-verdict{padding:18px 20px;border-radius:14px;border:1px solid}
.rs-verdict b{font:700 19px Sora,sans-serif}.rs-verdict p{margin:8px 0 0;line-height:1.6;color:#DCE7E0}
.rs-verdict.good{background:#143A2B;border-color:#2E8B62}.rs-verdict.good b{color:#6FE3A8}
.rs-verdict.warn{background:#3A2E12;border-color:#B9770E}.rs-verdict.warn b{color:#F2C26B}
.rs-verdict.bad{background:#3A1D1A;border-color:#B4372E}.rs-verdict.bad b{color:#FF9A8C}
.rs-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
.rs-two>div,.rs-card{padding:18px;border-radius:14px;background:#1C2B24;border:1px solid #2A3A32}
.rs ul,.rs ol{margin:0;padding-left:20px;line-height:1.75;font-size:14px;color:#DCE7E0}
.rs .flags li::marker{color:#FF9A8C}
.rs-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.rs-pct{font:700 26px Sora,sans-serif;color:#6FD0B0}
.rs-bar{height:8px;border-radius:8px;background:#2A3A32;overflow:hidden;margin:8px 0}
.rs-bar i{display:block;height:100%;background:#3FA386;transition:width .6s}
.rs-chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.rs-chip{padding:4px 12px;border-radius:99px;font-size:13px;background:#27402F;color:#CFE9DD}
.rs-chip.good{background:#143A2B;color:#6FE3A8}.rs-chip.bad{background:#3A1D1A;color:#FF9A8C}
.rs-ghost{padding:8px 16px;border-radius:10px;border:1px solid #3A5247;background:none;color:#E8EFEA;cursor:pointer;font:600 13px Inter,sans-serif}
.rs-ghost:hover{background:#27402F}
.rs-actions{display:flex;gap:8px;flex-wrap:wrap}
.rs-headline{margin:14px 0 4px;font:600 18px Sora,sans-serif;color:#fff}
.rs-pair{margin:10px 0;padding:12px 14px;border-radius:10px;background:#15201B;font-size:14px;line-height:1.6}
.rs-pair p{margin:0}.rs-pair .was{color:#FF9A8C;text-decoration:line-through}.rs-pair .now{color:#6FE3A8;margin-top:6px}
.rs button:focus-visible{outline:2px solid #6FD0B0;outline-offset:2px}
`;
