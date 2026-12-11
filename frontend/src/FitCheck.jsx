import { useEffect, useState } from "react";
import { X, Target, Check, ArrowRight, Clock, Hammer, Lightbulb } from "lucide-react";
import { api } from "./api";

const COLORS = { strong: "#4dffb0", possible: "#F2B84B", stretch: "#ff8a6b", check: "#9aa6c4" };

function Ring({ value, label, color }) {
  const R = 30;
  const C = 2 * Math.PI * R;
  const v = value === null || value === undefined ? null : Math.max(0, Math.min(100, value));
  return (
    <div style={s.ringBox}>
      <svg viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
        <circle cx="38" cy="38" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
        {v !== null && (
          <circle cx="38" cy="38" r={R} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C - (C * v) / 100}
            transform="rotate(-90 38 38)" style={{ transition: "stroke-dashoffset .8s" }} />
        )}
        <text x="38" y="43" textAnchor="middle" fill="#EDF1F8" fontSize="17" fontWeight="700">
          {v === null ? "–" : Math.round(v)}
        </text>
      </svg>
      <span style={s.ringLabel}>{label}</span>
    </div>
  );
}

// "Check my fit": match score, skill gaps and a small roadmap for one job.
export default function FitCheck({ job, applied, onApply, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .post("/ai/job-fit/", { job_id: job.id })
      .then((d) => !cancelled && setData(d))
      .catch((e) => {
        if (!cancelled) {
          setError(e.status === 403 ? "Fit check is only available for student accounts." : e.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [job.id]);

  const color = data ? COLORS[data.verdict.level] : "#9aa6c4";
  const totalHours = data ? data.roadmap.reduce((n, r) => n + r.hours, 0) : 0;

  return (
    <div style={s.backdrop} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Check my fit">
        <div style={s.header}>
          <div>
            <h2 style={s.title}><Target size={18} /> Check my fit</h2>
            <p style={s.sub}>{job.title} at {job.company}</p>
          </div>
          <button style={s.iconBtn} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        {!data && !error && <p style={s.sub}>Checking your skills against this job...</p>}
        {error && <p style={s.error}>{error}</p>}

        {data && (
          <>
            <div style={s.rings}>
              <Ring value={data.match_percentage} label="Skill match" color={color} />
              <Ring value={data.ats_score} label="Resume ATS" color="#6aa8ff" />
              <Ring value={data.avg_interview_score} label="Interview avg" color="#c58bff" />
            </div>

            <div style={{ ...s.verdict, borderColor: color, color }}>{data.verdict.label}</div>
            {data.headline && <p style={s.headline}>{data.headline}</p>}

            {data.profile_missing && (
              <p style={s.hint}>Add your skills in your profile first, so the match is accurate.</p>
            )}
            {data.match_percentage === null && !data.profile_missing && (
              <p style={s.hint}>This job did not list required skills, so there is no match score.</p>
            )}

            {(data.matched_skills.length > 0 || data.missing_skills.length > 0) && (
              <div style={s.tags}>
                {data.matched_skills.map((k) => (
                  <span key={k} style={{ ...s.tag, ...s.have }}><Check size={12} /> {k}</span>
                ))}
                {data.missing_skills.map((k) => (
                  <span key={k} style={{ ...s.tag, ...s.miss }}>{k}</span>
                ))}
              </div>
            )}

            {data.roadmap.length > 0 && (
              <>
                <p style={s.label}>
                  Your roadmap <span style={s.hours}><Clock size={12} /> about {totalHours} hours</span>
                </p>
                {data.roadmap.map((r, i) => (
                  <div key={r.skill} style={s.step}>
                    <div style={s.stepNum}>{i + 1}</div>
                    <div style={{ flex: 1 }}>
                      <b style={{ textTransform: "capitalize" }}>{r.skill}</b>
                      <span style={s.hours}> {r.hours}h</span>
                      <p style={s.stepText}>{r.learn}</p>
                      <p style={s.stepText}><Hammer size={12} /> {r.project}</p>
                    </div>
                  </div>
                ))}
              </>
            )}

            {data.resume_tip && (
              <p style={s.tip}><Lightbulb size={14} /> {data.resume_tip}</p>
            )}

            <button style={{ ...s.apply, ...(applied ? s.applied : {}) }}
              disabled={applied} onClick={() => onApply(job.id)}>
              {applied ? <><Check size={16} /> Applied</> : <>Apply now <ArrowRight size={16} /></>}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const s = {
  backdrop: { position: "fixed", inset: 0, background: "rgba(5,8,18,0.75)", zIndex: 1000,
    display: "flex", alignItems: "center", justifyContent: "center", padding: 16 },
  modal: { width: "100%", maxWidth: 600, maxHeight: "90vh", overflowY: "auto", background: "#111830",
    color: "#EDF1F8", border: "1px solid #25304f", borderRadius: 16, padding: 24,
    display: "flex", flexDirection: "column", gap: 12 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  title: { margin: 0, fontSize: 20, display: "flex", alignItems: "center", gap: 8 },
  sub: { margin: "4px 0 0", color: "#9aa6c4", fontSize: 14 },
  iconBtn: { background: "transparent", border: "none", color: "#9aa6c4", cursor: "pointer" },
  rings: { display: "flex", justifyContent: "space-around", padding: "8px 0" },
  ringBox: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 },
  ringLabel: { fontSize: 12, color: "#9aa6c4" },
  verdict: { border: "1px solid", borderRadius: 10, padding: "8px 12px", fontWeight: 700,
    textAlign: "center", fontSize: 14 },
  headline: { margin: 0, fontSize: 14, color: "#c8d1e8" },
  hint: { margin: 0, fontSize: 13, color: "#9aa6c4" },
  error: { margin: 0, color: "#ff8a8a", fontSize: 14 },
  tags: { display: "flex", gap: 6, flexWrap: "wrap" },
  tag: { fontSize: 12, padding: "3px 10px", borderRadius: 999, display: "inline-flex", alignItems: "center", gap: 4 },
  have: { background: "rgba(80,200,140,0.15)", color: "#6fdca8" },
  miss: { background: "rgba(255,138,138,0.12)", color: "#ff9d9d" },
  label: { margin: "6px 0 0", color: "#9aa6c4", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5,
    display: "flex", justifyContent: "space-between" },
  hours: { color: "#F2B84B", fontSize: 12, display: "inline-flex", alignItems: "center", gap: 3 },
  step: { display: "flex", gap: 12, background: "#0A0F1E", border: "1px solid #25304f",
    borderRadius: 12, padding: 12 },
  stepNum: { width: 26, height: 26, borderRadius: "50%", background: "#F2B84B", color: "#0A0F1E",
    fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" },
  stepText: { margin: "4px 0 0", fontSize: 13, color: "#c8d1e8" },
  tip: { margin: 0, fontSize: 13, color: "#F2B84B", display: "flex", gap: 6, alignItems: "flex-start" },
  apply: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 16px",
    borderRadius: 10, border: "none", cursor: "pointer", background: "#F2B84B", color: "#0A0F1E",
    fontWeight: 700, fontSize: 14 },
  applied: { background: "#25304f", color: "#9aa6c4", cursor: "default" },
};
