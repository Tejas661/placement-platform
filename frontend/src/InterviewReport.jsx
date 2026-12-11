import { useEffect, useState } from "react";
import { api } from "./api";

const bar = (n) => (n >= 70 ? "#4dffb0" : n >= 50 ? "#E3B341" : "#E0704F");

// AI report card for the whole mock interview.
export default function InterviewReport({ questions, autoRun = false }) {
  const [loading, setLoading] = useState(false);
  const [r, setR] = useState(null);
  const [error, setError] = useState("");

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      setR(await api.post("/ai/interview-report/", { questions }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoRun) generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy = () => {
    const text = [
      `Interview report: ${r.average_score}/100 (${r.level})`, r.headline, "",
      "Strengths:", ...r.strengths.map((x) => `- ${x}`), "",
      "Improve:", ...r.improvements.map((x) => `- ${x}`), "",
      "Practice plan:", ...r.practice_plan.map((p) => `${p.day}: ${p.task}`),
    ].join("\n");
    navigator.clipboard?.writeText(text).catch(() => {});
  };

  return (
    <div style={s.box}>
      <button className="mi-btn primary" onClick={generate} disabled={loading}>
        <span aria-hidden="true">📊</span> {loading ? "Writing your report..." : r ? "Refresh AI report" : "Get AI report card"}
      </button>
      {error && <p style={s.err}>{error}</p>}

      {r && (
        <div style={s.card}>
          <div style={s.top}>
            <div style={{ ...s.big, color: bar(r.average_score) }}>{r.average_score}<small>/100</small></div>
            <div>
              <b style={{ fontSize: 17 }}>{r.level}</b>
              <p style={s.dim}>{r.headline}</p>
            </div>
          </div>

          {r.questions.map((q) => (
            <div key={q.question} style={{ marginTop: 8 }}>
              <div style={s.qrow}><span style={s.qtext}>{q.question}</span><b>{q.score}</b></div>
              <div style={s.track}><i style={{ ...s.fill, width: `${q.score}%`, background: bar(q.score) }} /></div>
            </div>
          ))}

          {r.strengths.length > 0 && <><h4 style={s.h}>Strengths</h4>{r.strengths.map((x, i) => <p key={i} style={s.p}>✓ {x}</p>)}</>}
          {r.improvements.length > 0 && <><h4 style={s.h}>Improve next</h4>{r.improvements.map((x, i) => <p key={i} style={s.p}>⚠ {x}</p>)}</>}
          {r.communication_tip && <p style={s.tip}>💡 {r.communication_tip}</p>}

          {r.practice_plan.length > 0 && (
            <>
              <h4 style={s.h}>Your 3-day practice plan</h4>
              {r.practice_plan.map((p, i) => (
                <p key={i} style={s.p}><b style={{ color: "#E3B341" }}>{p.day}</b> {p.task}</p>
              ))}
            </>
          )}
          {r.topics_to_revise.length > 0 && (
            <div style={s.chips}>{r.topics_to_revise.map((t) => <span key={t} style={s.chip}>{t}</span>)}</div>
          )}
          {r.source === "rules" && <p style={s.dim}>AI is busy, so this report uses your saved feedback.</p>}
          <button className="mi-btn" style={{ marginTop: 10 }} onClick={copy}>📋 Copy report</button>
        </div>
      )}
    </div>
  );
}

const s = {
  box: { display: "flex", flexDirection: "column", gap: 10, margin: "10px 0" },
  card: { padding: 16, borderRadius: 16, border: "1px solid rgba(63,163,134,.45)",
    background: "linear-gradient(160deg, rgba(63,163,134,.12), rgba(227,179,65,.06))" },
  top: { display: "flex", gap: 16, alignItems: "center" },
  big: { fontSize: 48, fontWeight: 700, lineHeight: 1 },
  dim: { margin: "4px 0 0", fontSize: 13, color: "#93A79C" },
  qrow: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 },
  qtext: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#93A79C" },
  track: { height: 6, borderRadius: 4, background: "rgba(255,255,255,.1)", overflow: "hidden", marginTop: 3 },
  fill: { display: "block", height: "100%", transition: "width .8s" },
  h: { margin: "14px 0 4px", fontSize: 13, textTransform: "uppercase", letterSpacing: 0.6, color: "#E3B341" },
  p: { margin: "3px 0", fontSize: 14 },
  tip: { margin: "12px 0 0", fontSize: 14, color: "#E3B341" },
  chips: { display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 },
  chip: { fontSize: 12, padding: "3px 10px", borderRadius: 999, background: "rgba(255,255,255,.08)" },
  err: { margin: 0, color: "#ff9d9d", fontSize: 13 },
};
