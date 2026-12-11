import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Mic, Copy, Check, Mail, Clock } from "lucide-react";
import { api } from "./api";

const TABS = [["kit", "Interview prep"], ["email", "Follow-up email"]];

function Email({ job }) {
  const [kind, setKind] = useState("follow_up");
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const write = async () => {
    setBusy(true);
    setError("");
    try {
      setMail(await api.post("/ai/application-email/", { job_id: job.id, kind }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${mail.subject}\n\n${mail.body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Select the text and copy it yourself.");
    }
  };

  return (
    <>
      <p style={s.sub}>Write a polite email to the recruiter. You send it yourself from your own email.</p>
      <div style={s.row}>
        {[["follow_up", "Ask about my application"], ["thank_you", "Thank you after interview"]].map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)} style={{ ...s.chip, ...(kind === k ? s.chipOn : {}) }}>{l}</button>
        ))}
      </div>
      <button style={s.primary} onClick={write} disabled={busy}>{busy ? "Writing…" : mail ? "Write again" : "Write the email"}</button>
      {error && <p style={s.error}>{error}</p>}
      {mail && (
        <>
          <p style={s.label}>Subject</p>
          <p style={{ margin: 0, fontWeight: 600 }}>{mail.subject}</p>
          <p style={s.label}>Email (you can edit it before sending)</p>
          <textarea style={s.area} rows={11} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
          <div style={s.row}>
            <button style={s.secondary} onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}</button>
            {mail.to && (
              <a style={{ ...s.secondary, textDecoration: "none" }}
                href={`mailto:${mail.to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`}>
                <Mail size={15} /> Open in my email app
              </a>
            )}
          </div>
          {!mail.to && <p style={s.hint}>The recruiter has not added an email address, so copy the text and send it through their contact details.</p>}
        </>
      )}
    </>
  );
}

function Kit({ data, job, onPractice }) {
  const minutes = data.cram_plan.reduce((n, p) => n + p.minutes, 0);
  return (
    <>
      {data.source === "template" && <p style={s.hint}>AI is not available right now, so this kit is built from templates.</p>}
      <div style={s.match}>
        {data.match_percentage !== null && <b style={{ fontSize: 22, color: "#F2B84B" }}>{Math.round(data.match_percentage)}%</b>}
        <span style={s.hint}>skill match</span>
        {data.matched_skills.map((k) => <span key={k} style={{ ...s.tag, ...s.have }}>{k}</span>)}
        {data.missing_skills.map((k) => <span key={k} style={{ ...s.tag, ...s.miss }}>{k}</span>)}
      </div>

      <button style={s.primary} onClick={onPractice}><Mic size={16} /> Practise this interview with Ananya</button>

      <p style={s.label}>Likely technical questions</p>
      <ol style={s.list}>{data.technical_questions.map((q, i) => <li key={`${i}-${q}`}>{q}</li>)}</ol>
      <p style={s.label}>Likely HR questions at {job.company}</p>
      <ol style={s.list}>{data.hr_questions.map((q, i) => <li key={`${i}-${q}`}>{q}</li>)}</ol>

      <p style={s.label}>Revise these first</p>
      {data.revise.map((r, i) => (
        <p key={`${i}-${r.topic}`} style={{ margin: "6px 0", fontSize: 14 }}><b style={{ textTransform: "capitalize" }}>{r.topic}</b> <span style={s.hint}>{r.why}</span></p>
      ))}

      <p style={s.label}>Stories to prepare {data.used_resume ? "(from your resume projects)" : ""}</p>
      {data.stories.map((x, i) => (
        <div key={`${i}-${x.prompt}`} style={s.story}><b>{x.prompt}</b><span style={s.hint}>Use: {x.use}</span></div>
      ))}
      {!data.used_resume && <p style={s.hint}>Scan your resume in the Resume Analyzer and your own projects will appear here.</p>}

      <p style={s.label}><Clock size={12} /> Last-hour plan ({minutes} minutes)</p>
      {data.cram_plan.map((p, i) => (
        <p key={`${i}-${p.task}`} style={{ margin: "6px 0", fontSize: 14 }}><b style={{ color: "#F2B84B" }}>{p.minutes} min</b> {p.task}</p>
      ))}
    </>
  );
}

// Interview prep for one job: likely questions, what to revise, stories, a last-hour plan, and email drafts.
export default function PrepKit({ job, onClose }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState("kit");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let off = false;
    api
      .post("/ai/prep-kit/", { job_id: job.id })
      .then((d) => !off && setData(d))
      .catch((e) => !off && setError(e.status === 403 ? "The prep kit is only available for student accounts." : e.message));
    return () => {
      off = true;
    };
  }, [job.id]);

  const practise = () => navigate(`/mock-interview?job=${job.id}&title=${encodeURIComponent(job.title)}`);

  return (
    <div style={s.backdrop} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Interview prep kit">
        <div style={s.header}>
          <div>
            <h2 style={s.title}>🎯 Prep kit</h2>
            <p style={s.sub}>{job.title} at {job.company}</p>
          </div>
          <button style={s.iconBtn} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div style={s.row}>
          {TABS.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{ ...s.chip, ...(tab === k ? s.chipOn : {}) }}>{l}</button>
          ))}
        </div>
        {error && <p style={s.error}>{error}</p>}
        {tab === "kit" && !data && !error && <p style={s.sub}>Building your prep kit…</p>}
        {tab === "kit" && data && <Kit data={data} job={job} onPractice={practise} />}
        {tab === "email" && <Email job={job} />}
      </div>
    </div>
  );
}

const s = {
  backdrop: { position: "fixed", inset: 0, background: "rgba(5,8,18,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 },
  modal: { width: "100%", maxWidth: 660, maxHeight: "90vh", overflowY: "auto", background: "#111830", color: "#EDF1F8", border: "1px solid #25304f", borderRadius: 16, padding: 24, display: "flex", flexDirection: "column", gap: 10, textAlign: "left" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  title: { margin: 0, fontSize: 20 },
  sub: { margin: "4px 0 0", color: "#9aa6c4", fontSize: 14 },
  iconBtn: { background: "transparent", border: "none", color: "#9aa6c4", cursor: "pointer" },
  row: { display: "flex", gap: 8, flexWrap: "wrap" },
  chip: { padding: "6px 14px", borderRadius: 999, border: "1px solid #25304f", background: "transparent", color: "#c8d1e8", cursor: "pointer", fontSize: 13 },
  chipOn: { background: "#F2B84B", color: "#0A0F1E", border: "1px solid #F2B84B", fontWeight: 600 },
  primary: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 16px", borderRadius: 10, border: "none", cursor: "pointer", background: "#F2B84B", color: "#0A0F1E", fontWeight: 700, fontSize: 14 },
  secondary: { display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10, border: "1px solid #25304f", background: "transparent", color: "#EDF1F8", cursor: "pointer", fontSize: 13 },
  label: { margin: "10px 0 0", color: "#9aa6c4", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, display: "flex", gap: 6, alignItems: "center" },
  list: { margin: 0, paddingLeft: 20, lineHeight: 1.7, fontSize: 14 },
  hint: { color: "#9aa6c4", fontSize: 13, margin: 0 },
  error: { margin: 0, color: "#ff8a8a", fontSize: 14 },
  match: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" },
  tag: { fontSize: 12, padding: "3px 10px", borderRadius: 999 },
  have: { background: "rgba(80,200,140,0.15)", color: "#6fdca8" },
  miss: { background: "rgba(255,138,138,0.12)", color: "#ff9d9d" },
  story: { display: "flex", flexDirection: "column", gap: 2, padding: "8px 12px", margin: "6px 0", background: "#0A0F1E", border: "1px solid #25304f", borderRadius: 10, fontSize: 14 },
  area: { background: "#0A0F1E", color: "#EDF1F8", border: "1px solid #25304f", borderRadius: 10, padding: 12, fontSize: 14, lineHeight: 1.6, resize: "vertical", fontFamily: "inherit" },
};
