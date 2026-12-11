import { useState } from "react";
import { api } from "./api";

const SEV = { high: "#ff8a7a", medium: "#f0cf86", low: "#7fd6a8" };

// AI helper on the Post a job form: writes the post from rough notes, and checks it before publishing.
export default function PostJobAssistant({ form, onChange }) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);
  const [check, setCheck] = useState(null);

  const write = async () => {
    setBusy("draft");
    setError("");
    try {
      const d = await api.post("/ai/recruiter/job-draft/", {
        title: form.title, company: form.company, job_type: form.job_type, work_mode: form.work_mode,
        notes, description: form.description,
      });
      onChange({ description: d.description, required_skills: d.required_skills_text });
      setDraft(d);
      setCheck(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const run = async () => {
    setBusy("check");
    setError("");
    try {
      setCheck(await api.post("/ai/recruiter/job-check/", {
        title: form.title, description: form.description, required_skills: form.required_skills,
        salary: form.salary, job_type: form.job_type,
      }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="pja">
      <style>{css}</style>
      <h3>✨ AI job post helper</h3>
      <p className="pja-sub">Write a few rough notes and the AI writes a clear post and picks the skills. Then check it before you publish.</p>
      <textarea rows={3} maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)}
        placeholder="e.g. build REST APIs in Django, write tests, work with a small team, 6 month internship" aria-label="Rough notes about the role" />
      <div className="pja-row">
        <button type="button" className="pja-btn gold" onClick={write} disabled={!!busy || !form.title.trim() || (!notes.trim() && !form.description.trim())}>
          {busy === "draft" ? "Writing…" : draft ? "Write again" : "Write the post with AI"}
        </button>
        <button type="button" className="pja-btn" onClick={run} disabled={!!busy || !form.description.trim()}>
          {busy === "check" ? "Checking…" : "Check my post"}
        </button>
      </div>
      {!form.title.trim() && <p className="pja-hint">Enter the job title above first.</p>}
      {error && <div className="pja-error" role="alert">{error}</div>}

      {draft && (
        <p className="pja-ok" role="status">
          Filled the description and required skills above{draft.source === "template" ? " from a template (AI is not available right now)" : ""}.
          Edit anything you like.
          {draft.nice_to_have?.length > 0 && <> Nice to have: {draft.nice_to_have.join(", ")}.</>}
        </p>
      )}

      {check && (
        <div className="pja-result">
          <div className="pja-score" style={{ color: check.score >= 85 ? "#4ade80" : check.score >= 65 ? "#f0cf86" : "#ff8a7a" }}>
            {check.score}<small>/100</small>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <b>{check.label}</b>
            {check.issues.map((i) => (
              <p key={i.title} className="pja-issue">
                <span style={{ color: SEV[i.severity] }}>●</span> <b>{i.title}.</b> {i.detail} <em>{i.fix}</em>
              </p>
            ))}
            {check.passed.length > 0 && <p className="pja-pass">✓ {check.passed.join("  ✓ ")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

const css = `
.pja{margin:22px 0 4px;padding:18px;border-radius:14px;border:1px dashed rgba(240,207,134,.55);background:rgba(240,207,134,.05)}
.pja h3{margin:0 0 4px;font-family:'Sora',sans-serif;font-size:17px}
.pja-sub{margin:0 0 12px;color:#9ca3af;font-size:13px}
.pja textarea{width:100%;padding:12px 14px;border-radius:10px;border:1px solid #34435d;background:#121b2e;color:#f4f6fb;font:inherit;font-size:14px;resize:vertical}
.pja-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.pja-btn{padding:10px 18px;border-radius:10px;border:1px solid #34435d;background:transparent;color:#f4f6fb;cursor:pointer;font:600 14px 'DM Sans',sans-serif}
.pja-btn.gold{background:linear-gradient(135deg,#f0cf86,#d4a84f);color:#111827;border-color:transparent}
.pja-btn:disabled{opacity:.45;cursor:not-allowed}
.pja-hint{margin:8px 0 0;font-size:13px;color:#7c8798}
.pja-error{margin-top:12px;padding:10px 14px;border-radius:10px;background:rgba(232,96,76,.12);border:1px solid rgba(232,96,76,.4);color:#ffb4a8;font-size:14px}
.pja-ok{margin:12px 0 0;font-size:13px;color:#4ade80}
.pja-result{display:flex;gap:18px;align-items:flex-start;margin-top:14px;padding-top:14px;border-top:1px solid #263247;flex-wrap:wrap}
.pja-score{font:700 44px 'Sora',sans-serif;line-height:1}.pja-score small{font-size:16px;color:#9ca3af}
.pja-issue{margin:8px 0 0;font-size:14px;line-height:1.5;color:#c4cbd8}.pja-issue em{display:block;color:#f0cf86;font-style:normal}
.pja-pass{margin:12px 0 0;font-size:13px;color:#4ade80}
`;
