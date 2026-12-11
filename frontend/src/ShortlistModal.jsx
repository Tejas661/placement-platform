import { useEffect, useState } from "react";
import { api } from "./api";
import { rxCss } from "./rxStyle";

const KINDS = [["shortlist", "Shortlisted"], ["interview_invite", "Interview invite"], ["reject", "Kind rejection"], ["offer", "Offer"]];
const scoreColor = (n) => (n >= 75 ? "#1f8a5b" : n >= 50 ? "#b9770e" : "#b4372e");

function Kit({ id }) {
  const [kit, setKit] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let off = false;
    api.post(`/ai/recruiter/applications/${id}/interview-kit/`)
      .then((d) => !off && setKit(d))
      .catch((e) => !off && setError(e.message));
    return () => { off = true; };
  }, [id]);
  if (error) return <div className="rx-err">{error}</div>;
  if (!kit) return <p className="rx-sub">Preparing questions…</p>;
  return (
    <div>
      {kit.source === "template" && <p className="rx-sub">AI is not available, so these questions are built from the candidate's skills.</p>}
      {kit.questions.map((q, i) => (
        <div key={`${i}-${q.question}`} className="rx-q"><b>{q.question}</b><small>Tests: {q.why}</small><small>Good answer: {q.look_for}</small></div>
      ))}
    </div>
  );
}

function Mail({ id, defaultKind }) {
  const [kind, setKind] = useState(defaultKind);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const write = async () => {
    setBusy(true);
    setError("");
    try {
      setMail(await api.post(`/ai/recruiter/applications/${id}/message/`, { kind, note }));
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
    <div>
      <div className="rx-row">
        <select style={{ width: "auto" }} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Email type">
          {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input type="text" maxLength={400} style={{ flex: 1, minWidth: 180 }} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note to add (e.g. Friday 4 pm works)" aria-label="Optional note" />
        <button className="rx-btn blue" onClick={write} disabled={busy}>{busy ? "Writing…" : mail ? "Write again" : "Write email"}</button>
      </div>
      {error && <div className="rx-err">{error}</div>}
      {mail && (
        <div style={{ marginTop: 10 }}>
          <p className="rx-sub" style={{ margin: "0 0 6px" }}><b>Subject:</b> {mail.subject}</p>
          <textarea rows={9} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} aria-label="Email text" />
          <div className="rx-row" style={{ marginTop: 8 }}>
            <button className="rx-btn" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            {mail.to ? (
              <a className="rx-btn" style={{ textDecoration: "none" }}
                href={`mailto:${mail.to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`}>Open in email app</a>
            ) : <span className="rx-sub">This student has no email on file. Copy the text and send it another way.</span>}
          </div>
          <p className="rx-sub">The platform does not send emails. Check the text before you send it yourself.</p>
        </div>
      )}
    </div>
  );
}

function Candidate({ c, onStatus }) {
  const [open, setOpen] = useState(null); // "kit" | "mail"
  const toggle = (k) => setOpen(open === k ? null : k);
  return (
    <article className="rx-card">
      <div className="rx-cand">
        <div className="rx-rank">#{c.rank}</div>
        <div>
          <b style={{ fontSize: 16 }}>{c.username}</b>
          <span className="rx-sub" style={{ marginLeft: 8 }}>
            {c.course ? `${c.course}${c.college ? ` · ${c.college}` : ""}` : "Profile not filled"}
          </span>
          <p className="rx-sum">{c.summary}</p>
          <div>
            {c.matched_skills.map((s) => <span key={s} className="rx-chip good">{s}</span>)}
            {c.missing_skills.map((s) => <span key={s} className="rx-chip bad">missing: {s}</span>)}
            <span className="rx-chip plain">{c.status}</span>
          </div>
          {c.flags.map((f) => <p key={f} className="rx-flag">⚠ {f}</p>)}
          <p className="rx-ver"><b>Check in the interview:</b> {c.verify}</p>
        </div>
        <div className="rx-score"><b style={{ color: scoreColor(c.score) }}>{c.score}</b><small>fit score</small></div>
      </div>
      <div className="rx-row" style={{ marginTop: 12 }}>
        <button className={`rx-btn ${open === "kit" ? "blue" : ""}`} onClick={() => toggle("kit")}>Interview questions</button>
        <button className={`rx-btn ${open === "mail" ? "blue" : ""}`} onClick={() => toggle("mail")}>Write email</button>
        {c.status !== "shortlisted" && c.status !== "offered" && (
          <button className="rx-btn" onClick={() => onStatus(c, "shortlisted")}>Shortlist</button>
        )}
      </div>
      {open === "kit" && <div style={{ marginTop: 12 }}><Kit id={c.application_id} /></div>}
      {open === "mail" && <div style={{ marginTop: 12 }}><Mail id={c.application_id} defaultKind={c.status === "shortlisted" ? "interview_invite" : "shortlist"} /></div>}
    </article>
  );
}

// Applicants ranked fairly, with the reason, what to check, interview questions and email drafts.
export default function ShortlistModal({ job, onClose, onStatus }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let off = false;
    api.post(`/ai/recruiter/jobs/${job.id}/shortlist/`)
      .then((d) => !off && setData(d))
      .catch((e) => !off && setError(e.message));
    return () => { off = true; };
  }, [job.id]);

  const changeStatus = async (c, status) => {
    await onStatus(c, status);
    setData((d) => ({ ...d, candidates: d.candidates.map((x) => (x.application_id === c.application_id ? { ...x, status } : x)) }));
  };

  return (
    <div className="rx-back" onClick={onClose}>
      <style>{rxCss}</style>
      <div className="rx" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="AI shortlist">
        <div className="rx-head">
          <div><h2>✨ AI shortlist</h2><p className="rx-sub">{job.title}</p></div>
          <button className="rx-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {!data && !error && <p className="rx-sub">Reviewing applicants…</p>}
        {error && <div className="rx-err" role="alert">{error}</div>}
        {data && (
          <>
            <div className="rx-card"><b>Overview</b><p className="rx-sum" style={{ margin: "6px 0 0" }}>{data.overall}</p>
              {data.source === "rules" && <p className="rx-sub">AI is not available right now, so the reasons are written by rules.</p>}
            </div>
            <div className="rx-note">{data.note}</div>
            {data.candidates.length === 0 && <div className="rx-card rx-sub">No applicants yet.</div>}
            {data.candidates.map((c) => <Candidate key={c.application_id} c={c} onStatus={changeStatus} />)}
          </>
        )}
      </div>
    </div>
  );
}
