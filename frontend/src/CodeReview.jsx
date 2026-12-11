import { useEffect, useState } from "react";
import { api } from "./api";
import { Crumbs, ScoreRing } from "./gx";
import { gxCss, scoreColor } from "./gxStyle";

const LANGS = [["python", "Python"], ["java", "Java"], ["c++", "C++"], ["c", "C"], ["javascript", "JavaScript"], ["other", "Other"]];
const VERDICT_TONE = { correct: "good", mostly_correct: "good", has_bugs: "warn", incorrect: "bad", unclear: "plain" };
const MAX_CODE = 8000;

function History({ history }) {
  if (!history) return null;
  const top = history.recurring_weak_topics.slice(0, 6);
  const max = top[0]?.count || 1;
  return (
    <div className="gx-card">
      <h2>Your coding weaknesses over time</h2>
      {top.length === 0 && <p className="gx-muted">Review a few solutions and your recurring weak topics will show up here.</p>}
      {top.map((t) => (
        <div key={t.topic} style={{ margin: "10px 0" }}>
          <div className="gx-between" style={{ fontSize: 14 }}><b>{t.topic}</b><span className="gx-muted">weak in {t.count} review{t.count > 1 ? "s" : ""}</span></div>
          <div className="gx-bar"><i style={{ width: `${(t.count / max) * 100}%`, background: "#B4372E" }} /></div>
        </div>
      ))}
      {history.next_practice.length > 0 && (
        <>
          <h3>Practise next</h3>
          {history.next_practice.map((q) => (
            <p key={q.title} style={{ margin: "6px 0", fontSize: 14 }}>
              <span className={`gx-pill ${q.difficulty}`}>{q.difficulty}</span> {q.title} <span className="gx-muted">({q.topic})</span>
            </p>
          ))}
        </>
      )}
      {history.reviews.length > 0 && (
        <>
          <h3>Recent reviews {history.average_score !== null && <span className="gx-muted">· average score {history.average_score}</span>}</h3>
          {history.reviews.slice(0, 6).map((r) => (
            <p key={r.id} className="gx-muted" style={{ margin: "4px 0" }}>
              <b style={{ color: scoreColor(r.score) }}>{r.score}</b> · {r.language} · {r.time_complexity || "?"}
              {r.problem ? ` · ${r.problem}` : ""}
            </p>
          ))}
        </>
      )}
    </div>
  );
}

function Result({ r }) {
  const c = r.complexity;
  return (
    <>
      <div className="gx-card">
        <div className="gx-row" style={{ gap: 22 }}>
          <ScoreRing value={r.score} label={r.score_source === "ai" ? "logic score" : "static score"} color={scoreColor(r.score)} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <span className={`gx-chip ${VERDICT_TONE[r.verdict.level]}`}>{r.verdict.label}</span>
            <p style={{ margin: "6px 0 0" }}>
              Time <b>{c.time || "?"}</b>{c.space && <> · Space <b>{c.space}</b></>}
              {c.optimal_time && c.optimal_time !== "unknown" && <> · Best known <b>{c.optimal_time}</b></>}
            </p>
            {c.is_optimal === true && <p className="gx-muted" style={{ margin: "4px 0 0" }}>Your approach is already optimal.</p>}
            {c.tip && <p className="gx-muted" style={{ margin: "4px 0 0" }}>{c.tip}</p>}
            {c.estimated && <p className="gx-muted" style={{ margin: "4px 0 0" }}>Complexity is estimated from your loops and recursion.</p>}
          </div>
        </div>
        {r.source === "rules" && (
          <div className="gx-note">AI is not available right now. This is a basic check of loops, recursion and syntax. It cannot judge if the logic gives the right answer.</div>
        )}
      </div>

      {r.logic_issues.length > 0 && (
        <div className="gx-card">
          <h2>Logic problems</h2>
          {r.logic_issues.map((i) => (
            <div key={i.issue + i.line_hint} className="gx-quote">
              <b>{i.issue}</b>
              {i.line_hint && <div className="gx-muted">At: <span className="gx-code">{i.line_hint}</span></div>}
              {i.fix && <div style={{ color: "#1F6F5C", marginTop: 4 }}>Fix: {i.fix}</div>}
            </div>
          ))}
          {r.edge_cases_missed.length > 0 && <><h3>Inputs that would break it</h3><ul>{r.edge_cases_missed.map((e) => <li key={e}>{e}</li>)}</ul></>}
        </div>
      )}

      <div className="gx-grid">
        <div className="gx-card">
          <h2>Weak DSA topics</h2>
          {r.weak_topics.length === 0 && <p className="gx-muted">No clear weak topic in this code. Good.</p>}
          {r.weak_topics.map((w) => (
            <div key={w.topic} style={{ margin: "10px 0" }}>
              <span className="gx-chip bad">{w.topic}</span>
              <div className="gx-muted">{w.why}</div>
            </div>
          ))}
          {r.topics.length > 0 && <><h3>Topics in this code</h3>{r.topics.map((t) => <span key={t} className="gx-chip plain">{t}</span>)}</>}
        </div>

        <div className="gx-card">
          <h2>Practice these next</h2>
          {r.practice.map((q) => (
            <p key={q.title} style={{ margin: "8px 0", fontSize: 14 }}>
              <span className={`gx-pill ${q.difficulty}`}>{q.difficulty}</span> {q.title} <span className="gx-muted">({q.topic})</span>
            </p>
          ))}
        </div>
      </div>

      <div className="gx-card">
        <h2>Your improvement plan</h2>
        <ol>{r.improvement_plan.map((p) => <li key={p.step}>{p.step}</li>)}</ol>
        {r.style_notes.length > 0 && <><h3>Readability</h3><ul>{r.style_notes.map((n) => <li key={n}>{n}</li>)}</ul></>}
      </div>
    </>
  );
}

export default function CodeReview() {
  const [language, setLanguage] = useState("python");
  const [problem, setProblem] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(null);

  const loadHistory = () => api.get("/ai/code-review/history/").then(setHistory).catch(() => {});
  useEffect(() => {
    let off = false;
    api.get("/ai/code-review/history/").then((d) => !off && setHistory(d)).catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  const analyze = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await api.post("/ai/code-review/", { language, problem, code }));
      loadHistory();
    } catch (e) {
      setError(e.status === 429 ? "You have used the AI limit for now. Please try again later." : e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gx">
      <style>{gxCss}</style>
      <div className="gx-wrap">
        <Crumbs page="Code review" />
        <p className="gx-eyebrow">AI powered</p>
        <h1>Coding weakness detector</h1>
        <p className="gx-sub">Paste a solution. Find out if the logic is weak, its time complexity, which DSA topic to work on, and what to practise next. Your code is only read, never run.</p>

        <div className="gx-card" style={{ marginTop: 0 }}>
          <div className="gx-grid">
            <div>
              <label className="gx-label" style={{ marginTop: 0 }} htmlFor="lang">Language</label>
              <select id="lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="gx-label" style={{ marginTop: 0 }} htmlFor="prob">Problem (optional, helps the AI judge)</label>
              <input id="prob" className="gx-input" maxLength={300} value={problem}
                onChange={(e) => setProblem(e.target.value)} placeholder="e.g. Two Sum: return indices of two numbers that add to a target" />
            </div>
          </div>
          <label className="gx-label" htmlFor="code">Your code</label>
          <textarea id="code" className="code" spellCheck={false} maxLength={MAX_CODE} value={code}
            onChange={(e) => setCode(e.target.value)} placeholder="Paste your solution here…"
            onKeyDown={(e) => {
              if (e.key === "Tab") { // keep focus in the editor and insert spaces
                e.preventDefault();
                const { selectionStart: s, selectionEnd: en } = e.target;
                setCode(code.slice(0, s) + "    " + code.slice(en));
                requestAnimationFrame(() => { e.target.selectionStart = e.target.selectionEnd = s + 4; });
              }
            }} />
          <div className="gx-between"><span className="gx-muted">{code.length} / {MAX_CODE} characters</span></div>
          {error && <div className="gx-err" role="alert">{error}</div>}
          <button className="gx-btn wide" disabled={busy || code.trim().length < 10} onClick={analyze}>
            {busy ? "Reading your code…" : "Analyze my code →"}
          </button>
        </div>

        {result && <Result r={result} />}
        <History history={history} />
      </div>
    </div>
  );
}
