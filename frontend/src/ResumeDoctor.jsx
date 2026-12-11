import { useEffect, useState } from "react";
import { api } from "./api";

const Chips = ({ items, tone }) =>
  items.length ? (
    <div className="ra-chips" style={{ marginBottom: 8 }}>
      {items.map((s) => <span key={s} className={`ra-chip ${tone}`}>{s}</span>)}
    </div>
  ) : null;

const pill = (sev) => ({
  display: "inline-block", padding: "2px 9px", borderRadius: 99, font: "700 11px Inter", textTransform: "uppercase",
  letterSpacing: ".05em", marginRight: 8,
  background: sev === "high" ? "#FBE4E1" : sev === "medium" ? "#FDF1D8" : "#E3F0EB",
  color: sev === "high" ? "#B4372E" : sev === "medium" ? "#8A5A0B" : "#1F6F5C",
});

// Missing skills, mistakes and an improvement plan for the scanned resume.
export default function ResumeDoctor({ scanId }) {
  const [role, setRole] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let off = false;
    api
      .post("/ai/resume-doctor/", { scan_id: scanId, role })
      .then((d) => !off && (setData(d), setBusy(false)))
      .catch((e) => !off && (setError(e.message), setBusy(false)));
    return () => {
      off = true;
    };
  }, [scanId, role]);

  const changeRole = (value) => {
    setBusy(true);
    setError("");
    setRole(value);
  };

  const gap = data?.skill_gap;
  return (
    <section className="ra-card" style={{ textAlign: "left" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <h3 style={{ margin: 0 }}>🩺 Resume Doctor</h3>
        {data && (
          <select className="ra-input" style={{ width: "auto", minWidth: 220 }} value={role}
            onChange={(e) => changeRole(e.target.value)} aria-label="Target role">
            <option value="">Auto: {gap.role}</option>
            {data.roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}
      </div>
      {busy && !data && <p className="ra-muted">Checking skills and mistakes…</p>}
      {error && <div className="ra-error" role="alert">{error}</div>}

      {data && (
        <div style={{ opacity: busy ? 0.5 : 1, transition: "opacity .2s" }}>
          <h4>Skills for a {gap.role} ({gap.coverage}% covered)</h4>
          <div className="ra-bar" style={{ marginBottom: 12 }}><i style={{ width: `${gap.coverage}%` }} /></div>
          <Chips items={gap.have} tone="good" />
          {gap.missing_must.length > 0 && <><p className="ra-muted" style={{ margin: "8px 0 4px" }}>Missing, must have</p><Chips items={gap.missing_must} tone="bad" /></>}
          {gap.missing_one_of.map((g) => (
            <p key={g.join()} className="ra-muted" style={{ margin: "8px 0 4px" }}>
              Missing, add at least one: <b>{g.join(" / ")}</b>
            </p>
          ))}
          {gap.missing_nice.length > 0 && <><p className="ra-muted" style={{ margin: "8px 0 4px" }}>Good to add</p><Chips items={gap.missing_nice} tone="warn" /></>}

          <h4>Mistakes in your resume ({data.mistakes.length}{data.high_mistakes ? `, ${data.high_mistakes} serious` : ""})</h4>
          {data.mistakes.length === 0 && <p className="ra-muted">No clear mistakes found. Nice work.</p>}
          {data.mistakes.map((m) => (
            <div key={m.id} className="ra-rewrite">
              <p><span style={pill(m.severity)}>{m.severity}</span><b>{m.title}</b></p>
              <p className="ra-muted">{m.detail}</p>
              {m.example && <p style={{ margin: "6px 0", fontStyle: "italic" }}>“{m.example}”</p>}
              <p className="now">Fix: {m.fix}</p>
            </div>
          ))}

          <h4>How to improve it {data.source === "rules" && <span className="ra-muted">(basic plan)</span>}</h4>
          {data.summary && <p>{data.summary}</p>}
          <ol style={{ lineHeight: 1.8 }}>
            {data.plan.map((p) => (
              <li key={p.step}><span style={pill(p.impact)}>{p.impact}</span>{p.step}
                {p.why && <span className="ra-muted"> ({p.why})</span>}</li>
            ))}
          </ol>
          {data.rewrites.map((w) => (
            <div key={w.original} className="ra-rewrite">
              <p className="was">{w.original}</p>
              <p className="now">{w.improved}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
