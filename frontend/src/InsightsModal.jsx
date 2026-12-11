import { useEffect, useState } from "react";
import { api } from "./api";
import { rxCss } from "./rxStyle";

const FUNNEL = [["applied", "Applied"], ["shortlisted", "Shortlisted"], ["rejected", "Rejected"], ["offered", "Offers"]];

// What the pool of applicants says about the job post: skill gaps, speed, and what to change.
export default function InsightsModal({ job, onClose }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let off = false;
    api.get(`/ai/recruiter/jobs/${job.id}/insights/`)
      .then((x) => !off && setD(x))
      .catch((e) => !off && setError(e.message));
    return () => { off = true; };
  }, [job.id]);

  return (
    <div className="rx-back" onClick={onClose}>
      <style>{rxCss}</style>
      <div className="rx" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Hiring insights">
        <div className="rx-head">
          <div><h2>📊 Hiring insights</h2><p className="rx-sub">{job.title}</p></div>
          <button className="rx-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {!d && !error && <p className="rx-sub">Reading your applicants…</p>}
        {error && <div className="rx-err" role="alert">{error}</div>}
        {d && (
          <>
            <div className="rx-grid">
              <div className="rx-stat"><b>{d.applicants}</b><span>applicants</span></div>
              <div className="rx-stat"><b>{d.qualified}</b><span>strong fits (70+)</span></div>
              <div className="rx-stat"><b>{d.average_score ?? "–"}</b><span>average fit score</span></div>
              {FUNNEL.map(([k, l]) => <div key={k} className="rx-stat"><b>{d.funnel[k]}</b><span>{l}</span></div>)}
            </div>

            <h3>What to do next</h3>
            {d.advice.map((a) => <div key={a} className="rx-adv">💡 {a}</div>)}

            {d.skill_coverage.length > 0 && (
              <>
                <h3>How many applicants have each required skill</h3>
                <div className="rx-card">
                  {d.skill_coverage.map((c) => (
                    <div key={c.skill} style={{ margin: "8px 0" }}>
                      <div className="rx-row" style={{ justifyContent: "space-between", fontSize: 14 }}>
                        <b>{c.skill}</b><span className="rx-sub">{c.have} of {d.applicants} ({c.percent}%)</span>
                      </div>
                      <div className="rx-bar"><i style={{ width: `${c.percent}%`, background: c.percent < 30 ? "#b4372e" : undefined }} /></div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {d.talent_signals.length > 0 && (
              <>
                <h3>Skills applicants have that you did not ask for</h3>
                <div>{d.talent_signals.map((t) => <span key={t.skill} className="rx-chip plain">{t.skill} · {t.count}</span>)}</div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
