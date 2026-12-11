import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api";
import PostJobAssistant from "./PostJobAssistant";

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY = {
  title: "",
  company: "",
  location: "",
  job_type: "full_time",
  work_mode: "onsite",
  salary: "",
  deadline: "",
  required_skills: "",
  description: "",
};

function PostJob() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await api.post("/jobs/create/", form);
      setDone(true);
      setTimeout(() => navigate("/recruiter-dashboard"), 1200);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const field = (name, label, props = {}) => (
    <label className="pj-field">
      <span>{label}</span>
      <input name={name} value={form[name]} onChange={update} required {...props} />
    </label>
  );

  return (
    <div className="pj-root">
      <style>{css}</style>

      <form className="pj-card" onSubmit={handleSubmit}>
        <button type="button" className="pj-back" onClick={() => navigate("/recruiter-dashboard")}>
          ← Back to dashboard
        </button>

        <h1>Post a job</h1>
        <p className="pj-sub">Students will see this job as soon as you publish it.</p>

        <div className="pj-grid">
          {field("title", "Job title", { placeholder: "Backend Developer" })}
          {field("company", "Company", { placeholder: "Acme Pvt Ltd" })}
          {field("location", "Location", { placeholder: "Pune" })}
          {field("salary", "Salary", { placeholder: "6 LPA" })}

          <label className="pj-field">
            <span>Job type</span>
            <select name="job_type" value={form.job_type} onChange={update}>
              <option value="full_time">Full-time</option>
              <option value="internship">Internship</option>
              <option value="contract">Contract</option>
            </select>
          </label>

          <label className="pj-field">
            <span>Work mode</span>
            <select name="work_mode" value={form.work_mode} onChange={update}>
              <option value="onsite">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
            </select>
          </label>

          {field("deadline", "Last date to apply", { type: "date", min: today() })}
          {field("required_skills", "Required skills", { placeholder: "python, django, sql" })}
        </div>

        <p className="pj-hint">Separate skills with commas. Students are matched on these.</p>

        <label className="pj-field">
          <span>Description</span>
          <textarea
            name="description"
            value={form.description}
            onChange={update}
            rows={5}
            required
            placeholder="What will the person work on?"
          />
        </label>

        <PostJobAssistant form={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />

        {error && <div className="pj-error" role="alert">{error}</div>}
        {done && <div className="pj-ok" role="status">Job posted. Taking you back…</div>}

        <button className="pj-submit" type="submit" disabled={saving}>
          {saving ? "Publishing…" : "Publish job"}
        </button>
      </form>
    </div>
  );
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@500;700&family=DM+Sans:wght@400;500;700&display=swap');
.pj-root{min-height:100vh;padding:40px 16px;display:flex;justify-content:center;align-items:flex-start;
  background:radial-gradient(1200px 600px at 80% -10%,#16233f 0%,#070c18 60%);color:#f4f6fb;font-family:'DM Sans',Arial,sans-serif}
.pj-root *{box-sizing:border-box}
.pj-card{width:100%;max-width:720px;padding:34px;border-radius:18px;background:rgba(21,31,50,.75);
  border:1px solid #263247;backdrop-filter:blur(14px);box-shadow:0 20px 50px rgba(0,0,0,.4)}
.pj-card h1{font-family:'Sora',sans-serif;margin:18px 0 6px;font-size:30px}
.pj-sub{color:#9ca3af;margin:0 0 26px}
.pj-back{background:none;border:none;color:#9ca3af;cursor:pointer;font:inherit;padding:0}
.pj-back:hover{color:#f0cf86}
.pj-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
.pj-field{display:flex;flex-direction:column;gap:6px;font-size:14px;color:#c4cbd8}
.pj-field input,.pj-field select,.pj-field textarea{width:100%;padding:12px 14px;border-radius:10px;border:1px solid #34435d;
  background:#121b2e;color:#f4f6fb;font:inherit;font-size:15px;outline:none;transition:border-color .2s,box-shadow .2s}
.pj-field textarea{resize:vertical}
.pj-field input:focus,.pj-field select:focus,.pj-field textarea:focus{border-color:#d4a84f;box-shadow:0 0 0 3px rgba(212,168,79,.15)}
.pj-hint{font-size:13px;color:#7c8798;margin:8px 0 18px}
.pj-error{margin-top:16px;padding:12px 14px;border-radius:10px;background:rgba(232,96,76,.12);border:1px solid rgba(232,96,76,.4);color:#ffb4a8}
.pj-ok{margin-top:16px;padding:12px 14px;border-radius:10px;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.4);color:#4ade80}
.pj-submit{width:100%;margin-top:22px;padding:14px;border:none;border-radius:10px;cursor:pointer;font:700 15px 'DM Sans',sans-serif;
  color:#111827;background:linear-gradient(135deg,#f0cf86,#d4a84f);box-shadow:0 6px 0 #9a7a2e;transition:transform .12s,box-shadow .12s}
.pj-submit:hover:not(:disabled){transform:translateY(-2px)}
.pj-submit:active:not(:disabled){transform:translateY(4px);box-shadow:0 2px 0 #9a7a2e}
.pj-submit:disabled{opacity:.6;cursor:wait}
.pj-submit:focus-visible,.pj-back:focus-visible{outline:2px solid #f0cf86;outline-offset:3px}
@media (max-width:600px){.pj-grid{grid-template-columns:1fr}.pj-card{padding:24px 18px}}
`;

export default PostJob;
