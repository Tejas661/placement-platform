import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api";
import HRAvatar from "./HRAvatar";
import InterviewReport from "./InterviewReport";
import { roomCss } from "./interviewRoomStyle";
import { useInterviewerVoice } from "./useInterviewerVoice";
import { useSpeechInput } from "./useSpeechInput";

const MIN_WORDS = 3;
const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

// The live interview: Ananya asks one question at a time, out loud and on screen.
// The next question is made from the answer you just gave.
export default function AIInterviewRoom({ config, onExit }) {
  const navigate = useNavigate();
  const voice = useInterviewerVoice();
  const [phase, setPhase] = useState("loading"); // loading, speaking, answering, thinking, closing, report, failed
  const [turn, setTurn] = useState(null);
  const [shown, setShown] = useState(0);
  const [history, setHistory] = useState([]);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [autoListen, setAutoListen] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [results, setResults] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [closing, setClosing] = useState("");

  const mic = useSpeechInput(setAnswer);
  // refs let the long async steps read the latest values without restarting
  const run = useRef(0); // bumped when a step must be forgotten (new question, leaving the room)
  const hist = useRef([]);
  const evals = useRef([]);
  const answerRef = useRef("");
  const autoRef = useRef(true);
  const paused = useRef(false);
  const boundary = useRef(false);
  const voiceRef = useRef(voice);
  const micRef = useRef(mic);
  useEffect(() => {
    voiceRef.current = voice;
    micRef.current = mic;
    answerRef.current = answer;
    autoRef.current = autoListen;
  });

  const typer = useRef(null);
  const stopTyper = () => clearInterval(typer.current);

  // say the question while its words appear on screen
  const sayQuestion = useCallback(async (text, token) => {
    boundary.current = false;
    setShown(0);
    setPhase("speaking");
    stopTyper();
    const v = voiceRef.current;
    const pace = v.supported && !v.muted ? 62 : 16;
    typer.current = setInterval(() => {
      if (!boundary.current) setShown((s) => Math.min(text.length, s + 1));
    }, pace);
    await v.speak(text, (at, len) => {
      boundary.current = true;
      setShown((s) => Math.max(s, Math.min(text.length, at + (len || 4))));
    });
    stopTyper();
    if (token !== run.current) return;
    setShown(text.length);
    setPhase("answering");
    if (autoRef.current && !paused.current && micRef.current.supported) micRef.current.start("");
  }, []);

  const buildResults = useCallback(async () => {
    setPhase("report");
    setResults(await Promise.all(evals.current));
  }, []);

  const ask = useCallback(
    async (past) => {
      run.current += 1;
      const token = run.current;
      setPhase("thinking");
      setError("");
      let d;
      try {
        d = await api.post("/ai/interview/next/", {
          ...config.request, round: config.round, level: config.level, total: config.total, history: past,
        });
      } catch (e) {
        if (token === run.current) {
          setError(e.message);
          setPhase("failed");
        }
        return;
      }
      if (token !== run.current) return;
      if (d.done) {
        setClosing(d.closing);
        setPhase("closing");
        await voiceRef.current.speak(d.closing);
        if (token === run.current) buildResults();
        return;
      }
      setTurn(d);
      setAnswer("");
      setShown(0);
      setPhase("speaking");
      await voiceRef.current.speak(d.reaction); // her reaction to your last answer, or the greeting
      if (token !== run.current) return;
      await sayQuestion(d.question, token);
    },
    [config, sayQuestion, buildResults],
  );

  useEffect(() => {
    const first = setTimeout(() => ask([]), 0); // starts the interview (cleared if React remounts)
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    const pause = () => {
      // the proctor paused the interview: stop talking and listening, keep the question on screen
      paused.current = true;
      voiceRef.current.cancel();
      micRef.current.stop();
    };
    window.addEventListener("interview-pause", pause);
    return () => {
      run.current += 1;
      clearTimeout(first);
      clearInterval(id);
      stopTyper();
      window.removeEventListener("interview-pause", pause);
      voiceRef.current.cancel();
      micRef.current.stop();
    };
  }, [ask]);

  const submit = () => {
    const text = answerRef.current.trim();
    if (words(text) < MIN_WORDS) {
      setError("Please say a little more before you submit.");
      return;
    }
    mic.stop();
    voice.cancel();
    const item = { question: turn.question, answer: text, kind: turn.kind };
    const next = [...hist.current, item];
    hist.current = next;
    setHistory(next);
    // score this answer in the background while Ananya prepares the next question
    evals.current.push(
      api.post("/ai/evaluate-answer/", { question: item.question, answer: item.answer })
        .then((d) => ({ ...item, score: d.evaluation?.score ?? null, evaluation: d.evaluation }))
        .catch(() => ({ ...item, score: null })),
    );
    ask(next);
  };

  const replay = () => {
    if (!turn) return;
    paused.current = false;
    mic.stop();
    voice.cancel();
    run.current += 1;
    sayQuestion(turn.question, run.current);
  };

  const toggleMic = () => {
    paused.current = false;
    if (mic.listening) mic.stop();
    else mic.start(answerRef.current);
  };

  const endNow = () => {
    run.current += 1;
    mic.stop();
    voice.cancel();
    stopTyper();
    if (hist.current.length) buildResults();
    else onExit();
  };

  const talking = phase === "speaking" && voice.supported && !voice.muted;
  const thinking = phase === "thinking" || phase === "loading";
  const number = turn?.number || 1;
  const percent = Math.round((history.length / config.total) * 100);
  const canAnswer = phase === "answering";

  if (phase === "report") return <Report config={config} results={results} onExit={onExit} home={() => navigate("/dashboard")} />;

  let status = "Ananya is getting ready…";
  if (phase === "speaking") status = voice.supported && !voice.muted ? "Ananya is speaking…" : "Ananya is asking you…";
  else if (phase === "answering") status = mic.listening ? "Listening… speak now" : "Your turn to answer";
  else if (phase === "thinking") status = history.length ? "Ananya is thinking about your answer…" : "Ananya is getting ready…";
  else if (phase === "closing") status = "Ananya is wrapping up…";

  return (
    <div className="air">
      <style>{roomCss}</style>
      <div className="air-wrap">
        <div className="air-top">
          <span className="air-badge">{config.round === "hr" ? "🤝 HR round" : "💡 Knowledge round"}</span>
          <div className="air-prog">
            <small>Question {Math.min(number, config.total)} of {config.total} · {config.label}</small>
            <div className="air-bar"><i style={{ width: `${percent}%` }} /></div>
          </div>
          <span className="air-timer" aria-label="Time spent">⏱ {clock(seconds)}</span>
          {confirmEnd ? (
            <span className="air-row" style={{ margin: 0 }}>
              <button className="air-btn small" onClick={endNow}>End now</button>
              <button className="air-btn small" onClick={() => setConfirmEnd(false)}>Keep going</button>
            </span>
          ) : (
            <button className="air-btn small" onClick={() => setConfirmEnd(true)}>End interview</button>
          )}
        </div>

        <div className="air-grid">
          <div>
            <div className={`air-avatar ${talking ? "talking" : ""}`}>
              <HRAvatar talking={talking} listening={canAnswer && mic.listening} thinking={thinking} />
            </div>
            <p className="air-status" role="status">
              <span className={`air-dot ${talking || thinking ? "on" : ""} ${mic.listening ? "rec" : ""}`} />
              {status}
            </p>
            <div className="air-ctrl">
              <button className="air-btn small" onClick={() => voice.setMuted(!voice.muted)} aria-pressed={voice.muted}
                disabled={!voice.supported}>
                {voice.muted ? "🔇 Voice off" : "🔊 Voice on"}
              </button>
              <button className="air-btn small" onClick={replay} disabled={!turn || phase === "thinking"}>↻ Repeat question</button>
              {phase === "speaking" && <button className="air-btn small" onClick={() => voice.cancel()}>⏭ Skip voice</button>}
              {voice.voices.length > 1 && (
                <select value={voice.voiceName} onChange={(e) => voice.chooseVoice(e.target.value)} aria-label="Ananya's voice">
                  {voice.voices.slice(0, 8).map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
                </select>
              )}
            </div>
            {!voice.supported && <p className="air-hint">Your browser cannot speak. Read the question on screen. Chrome or Edge work best.</p>}
          </div>

          <div>
            <div className="air-card">
              <p className="air-react" aria-live="polite">{turn?.reaction || (phase === "thinking" ? "…" : "")}</p>
              <p className="air-qno">Question {Math.min(number, config.total)}</p>
              <p className="air-q" aria-live="polite">
                {phase === "closing" ? closing : turn ? turn.question.slice(0, shown) : ""}
                {(phase === "speaking" || phase === "closing" || thinking) && <span className="air-caret" />}
              </p>

              <div className="air-ans">
                <textarea
                  value={answer}
                  disabled={!canAnswer}
                  onChange={(e) => { setAnswer(e.target.value); setError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canAnswer) submit(); }}
                  placeholder={canAnswer ? "Speak with the microphone or type your answer here…" : "Listen to the question first…"}
                  aria-label="Your answer"
                />
                <div className="air-row">
                  {mic.supported && (
                    <button className={`air-btn ${mic.listening ? "rec" : ""}`} onClick={toggleMic} disabled={!canAnswer}>
                      {mic.listening ? "■ Stop microphone" : "🎤 Speak your answer"}
                    </button>
                  )}
                  <button className="air-btn primary" onClick={submit} disabled={!canAnswer || words(answer) < MIN_WORDS}>
                    {history.length + 1 >= config.total ? "Submit last answer ✓" : "Submit answer →"}
                  </button>
                  <span className="air-hint" style={{ margin: 0 }}>{words(answer)} words</span>
                </div>
                {mic.supported ? (
                  <label className="air-check" style={{ marginTop: 12 }}>
                    <input type="checkbox" checked={autoListen} onChange={(e) => setAutoListen(e.target.checked)} />
                    Start the microphone by itself after each question
                  </label>
                ) : (
                  <p className="air-hint">Voice answers need Chrome or Edge. You can type your answer here.</p>
                )}
                {mic.problem && <div className="air-err" role="alert">{mic.problem}</div>}
                {error && <div className="air-err" role="alert">{error}
                  {phase === "failed" && <div className="air-row"><button className="air-btn small" onClick={() => ask(hist.current)}>Try again</button></div>}
                </div>}
              </div>
            </div>

            {history.length > 0 && (
              <details>
                <summary>Conversation so far ({history.length})</summary>
                {history.map((h, i) => (
                  <div key={h.question} className="air-qa"><b>{i + 1}. {h.question}</b><p>{h.answer}</p></div>
                ))}
              </details>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Report({ config, results, onExit, home }) {
  const scored = (results || []).filter((r) => r.score !== null);
  const avg = scored.length ? Math.round(scored.reduce((n, r) => n + r.score, 0) / scored.length) : null;
  return (
    <div className="air">
      <style>{roomCss}</style>
      <div className="air-wrap" style={{ maxWidth: 820 }}>
        <p className="air-qno" style={{ marginTop: 24 }}>{config.round === "hr" ? "HR round" : "Knowledge round"} complete</p>
        <h1 style={{ margin: "4px 0 18px", fontSize: 32 }}>Here is how it went</h1>
        {!results && <p className="air-hint">Ananya is scoring your answers…</p>}
        {results && avg !== null && (
          <div className="air-card" style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
            <div className="air-big">{avg}<small>/100</small></div>
            <div style={{ flex: 1, minWidth: 220 }}>
              <b style={{ fontSize: 18 }}>{scored.length} of {results.length} answers scored</b>
              <p className="air-hint">Scores come from the AI reading each answer on its own.</p>
            </div>
          </div>
        )}
        {results && avg === null && (
          <div className="air-err">AI scoring is not available right now, so there are no scores. Your conversation is below.</div>
        )}
        {scored.length > 0 && <InterviewReport questions={scored.map((r) => r.question)} autoRun />}
        {results && (
          <div className="air-card" style={{ marginTop: 16 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Your conversation</h2>
            {results.map((r, i) => (
              <div key={r.question} className="air-qa">
                <b>{i + 1}. {r.question}{r.score !== null && <span className="air-score">{r.score}/100</span>}</b>
                <p>{r.answer}</p>
                {r.evaluation?.suggestions?.[0] && <p style={{ color: "#E3B341", marginTop: 6 }}>Improve: {r.evaluation.suggestions[0]}</p>}
              </div>
            ))}
          </div>
        )}
        <div className="air-row" style={{ marginTop: 22 }}>
          <button className="air-btn primary" onClick={onExit}>Take another interview</button>
          <button className="air-btn" onClick={home}>Back to dashboard</button>
        </div>
      </div>
    </div>
  );
}
