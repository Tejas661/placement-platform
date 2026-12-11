import { useState } from "react";
import { api } from "./api";

// After an answer is evaluated, the AI "interviewer" asks one sharper follow-up.
export default function FollowUp({ question, answer }) {
  const [loading, setLoading] = useState(false);
  const [fu, setFu] = useState(null);
  const [reply, setReply] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const ask = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    setReply("");
    try {
      setFu(await api.post("/ai/follow-up/", { question, answer }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const speak = () => {
    if (!window.speechSynthesis || !fu) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(fu.follow_up));
  };

  const check = async () => {
    setChecking(true);
    setError("");
    try {
      const d = await api.post("/ai/evaluate-answer/", { question: fu.follow_up, answer: reply });
      setResult(d.evaluation);
    } catch (e) {
      setError(e.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div style={s.box}>
      {!fu ? (
        <button className="mi-btn" onClick={ask} disabled={loading}>
          <span aria-hidden="true">🎯</span> {loading ? "Interviewer is thinking..." : "Ask me a follow-up"}
        </button>
      ) : (
        <>
          <p style={s.tag}>
            Interviewer follow-up {fu.source === "template" && <em style={s.dim}>(basic mode)</em>}
          </p>
          <p style={s.q}>{fu.follow_up}</p>
          {fu.reason && <p style={s.dim}>Why this question: {fu.reason}</p>}
          <div style={s.row}>
            <button className="mi-btn" onClick={speak}>🔊 Read aloud</button>
            <button className="mi-btn" onClick={ask} disabled={loading}>↻ Another one</button>
          </div>
          <textarea className="mi-ta" style={s.ta} rows={4} value={reply} maxLength={5000}
            onChange={(e) => setReply(e.target.value)} placeholder="Type your answer to the follow-up..." />
          <button className="mi-btn primary" onClick={check} disabled={checking || !reply.trim()}>
            {checking ? "Checking..." : "Evaluate follow-up answer"}
          </button>
          {result && (
            <div style={s.result}>
              <b>Follow-up score: {result.score}/100</b>
              {result.relevance && <p style={s.dim}>{result.relevance}</p>}
              {(result.suggestions || []).slice(0, 2).map((t, i) => <p key={i} style={s.dim}>→ {t}</p>)}
            </div>
          )}
        </>
      )}
      {error && <p style={s.err}>{error}</p>}
    </div>
  );
}

const s = {
  box: { display: "flex", flexDirection: "column", gap: 10, margin: "14px 0", padding: 14, borderRadius: 14,
    border: "1px dashed rgba(227,179,65,.55)", background: "rgba(227,179,65,.06)" },
  tag: { margin: 0, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.6, color: "#E3B341" },
  q: { margin: 0, fontSize: 17, fontWeight: 600 },
  dim: { margin: 0, fontSize: 13, color: "#93A79C" },
  row: { display: "flex", gap: 8, flexWrap: "wrap" },
  ta: { width: "100%", boxSizing: "border-box", resize: "vertical" },
  result: { padding: 10, borderRadius: 10, background: "rgba(77,255,176,.08)" },
  err: { margin: 0, color: "#ff9d9d", fontSize: 13 },
};
