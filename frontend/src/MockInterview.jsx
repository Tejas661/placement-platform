import { useState, useRef, useEffect, useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import ProctorGate from "./ProctorGate";
import InterviewSetup from "./InterviewSetup";
import { api } from "./api";
import FollowUp from "./FollowUp";
import InterviewReport from "./InterviewReport";
import AIInterviewRoom from "./AIInterviewRoom";
import InterviewerSetup from "./InterviewerSetup";

const DEFAULT_QUESTIONS = [
  "Tell me about yourself.",
  "What are your biggest strengths?",
  "Describe a challenge you faced and how you solved it.",
  "Why do you want to work with our company?",
  "Where do you see yourself in five years?",
  "Do you have any questions for us?",
];

const FILLERS = ["um", "uh", "like", "basically", "actually", "you know", "kind of", "sort of"];

const css = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@200;300;400;600&family=Space+Grotesk:wght@400;500;600&display=swap');

.mi { --bg:#0D1410; --line:rgba(160,200,180,.16); --text:#EEF3EF; --muted:#93A79C;
  --violet:#3FA386; --cyan:#E3B341; --pink:#E0704F; --good:#4dffb0;
  position:relative; min-height:100vh; overflow:hidden; box-sizing:border-box;
  font-family:'Space Grotesk',sans-serif; color:var(--text); background:var(--bg);
  display:flex; align-items:center; justify-content:center; padding:28px 16px; }
.mi *, .mi *::before, .mi *::after { box-sizing:border-box; }

/* ---------- background ---------- */
.mi-aurora { position:absolute; inset:0; pointer-events:none; }
.mi-aurora span { position:absolute; border-radius:50%; filter:blur(90px); opacity:.55; }
.mi-aurora span:nth-child(1){ width:520px;height:520px;background:var(--violet);top:-160px;left:-120px;animation:mi-drift 18s ease-in-out infinite alternate; }
.mi-aurora span:nth-child(2){ width:460px;height:460px;background:#1F6F5C;bottom:-180px;right:-100px;animation:mi-drift 22s ease-in-out infinite alternate-reverse; }
.mi-aurora span:nth-child(3){ width:300px;height:300px;background:var(--pink);top:40%;left:55%;opacity:.28;animation:mi-drift 26s ease-in-out infinite alternate; }
@keyframes mi-drift { to { transform:translate(90px,60px) scale(1.15); } }
.mi-grid { position:absolute; left:-50%; right:-50%; bottom:-10%; height:60%;
  background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);
  background-size:56px 56px; transform:perspective(520px) rotateX(62deg); transform-origin:bottom;
  mask-image:linear-gradient(to top,#000 10%,transparent 85%); -webkit-mask-image:linear-gradient(to top,#000 10%,transparent 85%);
  animation:mi-grid 3.5s linear infinite; pointer-events:none; }
@keyframes mi-grid { to { background-position:0 56px,0 0; } }

/* ---------- shell ---------- */
.mi-shell { position:relative; z-index:1; width:100%; max-width:980px; display:grid; grid-template-columns:230px 1fr; gap:20px; }
.mi-glass { background:linear-gradient(160deg,rgba(255,255,255,.075),rgba(255,255,255,.025));
  border:1px solid var(--line); border-radius:26px; backdrop-filter:blur(24px); -webkit-backdrop-filter:blur(24px);
  box-shadow:0 30px 80px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.1); }

/* sidebar */
.mi-side { padding:24px 18px; display:flex; flex-direction:column; gap:6px; }
.mi-brand { font-family:'Sora',sans-serif; font-weight:300; font-size:20px; margin:0 0 2px; letter-spacing:-.01em; }
.mi-brand b { font-weight:600; background:linear-gradient(120deg,var(--violet),var(--cyan)); -webkit-background-clip:text; background-clip:text; color:transparent; }
.mi-side small { color:var(--muted); margin-bottom:16px; font-size:13px; }
.mi-step { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:14px; border:1px solid transparent;
  background:none; color:var(--muted); font:500 14px 'Space Grotesk',sans-serif; text-align:left; cursor:pointer; transition:.2s; }
.mi-step:hover { background:rgba(255,255,255,.05); color:var(--text); }
.mi-step.on { background:rgba(63,163,134,.16); border-color:rgba(63,163,134,.45); color:var(--text); }
.mi-dot { flex:none; width:22px; height:22px; border-radius:50%; border:1.5px solid var(--line); display:grid; place-items:center; font-size:11px; }
.mi-step.done .mi-dot { background:var(--good); border-color:var(--good); color:#04210f; }
.mi-step.on .mi-dot { border-color:var(--cyan); box-shadow:0 0 12px rgba(227,179,65,.6); }
.mi-step span.t { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

/* main */
.mi-main { position:relative; padding:30px 34px 32px; }
.mi-main::before, .mi-main::after { content:""; position:absolute; width:26px; height:26px; border:2px solid var(--cyan); opacity:.7; pointer-events:none; }
.mi-main::before { top:14px; left:14px; border-right:0; border-bottom:0; border-top-left-radius:10px; }
.mi-main::after { bottom:14px; right:14px; border-left:0; border-top:0; border-bottom-right-radius:10px; }
.mi-top { display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; color:var(--muted); font-size:14px; }
.mi-bar { height:4px; border-radius:4px; background:rgba(255,255,255,.08); overflow:hidden; margin-bottom:22px; }
.mi-bar i { display:block; height:100%; background:linear-gradient(90deg,var(--violet),var(--cyan)); box-shadow:0 0 14px var(--cyan); transition:width .5s ease; }
.mi-timer { font-variant-numeric:tabular-nums; color:var(--text); }
.mi-timer.rec { color:var(--pink); }

/* orb */
.mi-stage { display:grid; place-items:center; height:210px; margin-bottom:6px; }
.mi-orbit { position:relative; width:190px; height:190px; display:grid; place-items:center; }
.mi-ring { position:absolute; inset:0; border-radius:50%; border:1px solid transparent;
  border-top-color:var(--cyan); border-left-color:rgba(63,163,134,.7); animation:mi-spin 7s linear infinite; }
.mi-ring.r2 { inset:14px; animation-duration:11s; animation-direction:reverse; border-top-color:var(--pink); border-left-color:rgba(227,179,65,.5); }
.mi-ring.r3 { inset:-12px; animation-duration:16s; opacity:.5; }
@keyframes mi-spin { to { transform:rotate(360deg); } }
.mi-core { width:112px; height:112px; border-radius:50%;
  background:radial-gradient(circle at 30% 26%,#fff 0%,var(--cyan) 20%,var(--violet) 60%,#134436 100%);
  box-shadow:0 0 50px rgba(63,163,134,.7),0 0 120px rgba(227,179,65,.3); animation:mi-breathe 4s ease-in-out infinite; }
.mi-orbit.speaking .mi-core { animation:mi-pulse .85s ease-in-out infinite; filter:hue-rotate(-50deg) saturate(1.2); }
.mi-orbit.listening .mi-core { animation:mi-pulse 1.3s ease-in-out infinite; filter:hue-rotate(60deg) saturate(1.3); }
.mi-orbit.speaking .mi-ring, .mi-orbit.listening .mi-ring { animation-duration:2.6s; }
@keyframes mi-breathe { 50% { transform:scale(1.05); } }
@keyframes mi-pulse { 50% { transform:scale(1.16); box-shadow:0 0 80px rgba(63,163,134,.95),0 0 170px rgba(227,179,65,.5); } }
.mi-status { text-align:center; color:var(--muted); font-size:13px; height:18px; margin:-8px 0 14px; }

.mi-q { font-family:'Sora',sans-serif; font-weight:300; font-size:27px; line-height:1.35; text-align:center; margin:8px auto 22px; max-width:620px; min-height:72px; text-wrap:balance; }
.mi-caret { display:inline-block; width:2px; height:1em; background:var(--cyan); margin-left:3px; vertical-align:-2px; animation:mi-blink 1s steps(1) infinite; }
@keyframes mi-blink { 50% { opacity:0; } }

/* buttons */
.mi-actions { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-bottom:24px; }
.mi-btn { display:inline-flex; align-items:center; gap:10px; font:500 15px 'Space Grotesk',sans-serif; color:var(--text); cursor:pointer;
  padding:13px 22px; border-radius:999px; border:1px solid var(--line); background:rgba(255,255,255,.06); transition:.2s; }
.mi-btn:hover:not(:disabled) { background:rgba(255,255,255,.13); border-color:rgba(160,200,180,.45); transform:translateY(-1px); }
.mi-btn:disabled { opacity:.4; cursor:not-allowed; }
.mi-btn.primary { border:none; color:#08130E; font-weight:600; background:linear-gradient(120deg,var(--violet),var(--cyan)); box-shadow:0 8px 30px rgba(63,163,134,.45); }
.mi-btn.rec { border:none; color:#fff; background:linear-gradient(120deg,#ff3d8b,var(--pink)); box-shadow:0 8px 30px rgba(224,112,79,.45); }
.mi-btn:focus-visible, .mi-ta:focus-visible, .mi-step:focus-visible { outline:2px solid var(--cyan); outline-offset:3px; }
.mi-wave { display:flex; gap:3px; align-items:center; height:16px; }
.mi-wave i { width:3px; border-radius:2px; background:currentColor; animation:mi-bar .8s ease-in-out infinite; }
.mi-wave i:nth-child(2){animation-delay:.12s}.mi-wave i:nth-child(3){animation-delay:.24s}.mi-wave i:nth-child(4){animation-delay:.36s}.mi-wave i:nth-child(5){animation-delay:.48s}
@keyframes mi-bar { 0%,100%{height:3px} 50%{height:16px} }

/* answer */
.mi-label { display:flex; justify-content:space-between; color:var(--muted); font-size:14px; margin-bottom:8px; }
.mi-ta { width:100%; min-height:130px; resize:vertical; padding:16px 18px; font:400 16px/1.6 'Space Grotesk',sans-serif; color:var(--text);
  background:rgba(9,16,12,.6); border:1px solid var(--line); border-radius:16px; transition:border-color .2s, box-shadow .2s; }
.mi-ta:focus { border-color:rgba(227,179,65,.55); box-shadow:0 0 0 4px rgba(227,179,65,.08); }
.mi-ta::placeholder { color:#6C8176; }

/* insights */
.mi-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-top:18px; }
.mi-stat { padding:14px 12px; border-radius:16px; background:rgba(255,255,255,.04); border:1px solid var(--line); text-align:center; }
.mi-stat b { display:block; font:300 26px 'Sora',sans-serif; }
.mi-stat span { color:var(--muted); font-size:13px; }
.mi-score { display:grid; place-items:center; position:relative; }
.mi-score svg { width:58px; height:58px; transform:rotate(-90deg); }
.mi-score em { position:absolute; font:600 15px 'Sora',sans-serif; font-style:normal; }
.mi-tip { margin-top:14px; padding:14px 16px; border-radius:14px; border:1px solid rgba(77,255,176,.3); background:rgba(77,255,176,.06); font-size:14px; line-height:1.55; }
.mi-feedback {
  margin-top: 20px;
  padding: 22px;
  border-radius: 16px;
  border: 1px solid rgba(63, 163, 134, 0.4);
  background: rgba(63, 163, 134, 0.08);
  color: white;
  line-height: 1.7;
}

.mi-feedback h3 {
  margin-bottom: 12px;
  color: #8FD6BD;
  font-size: 20px;
}

.mi-feedback pre {
  white-space: pre-wrap;
  font-family: inherit;
  font-size: 14px;
}
.mi-nav { display:flex; justify-content:space-between; margin-top:22px; }

@media (max-width:820px) {
  .mi-shell { grid-template-columns:1fr; }
  .mi-side { flex-direction:row; overflow-x:auto; padding:14px; gap:8px; }
  .mi-side .mi-brand, .mi-side small { display:none; }
  .mi-step { flex:none; } .mi-step span.t { display:none; }
  .mi-main { padding:26px 20px; } .mi-q { font-size:21px; }
  .mi-stats { grid-template-columns:repeat(2,1fr); }
}
@media (prefers-reduced-motion:reduce) {
  .mi *, .mi *::before, .mi *::after { animation:none !important; transition:none !important; }
}
`;

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function analyze(text, seconds) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lower = text.toLowerCase();
  const fillers = FILLERS.reduce((n, f) => n + (lower.match(new RegExp(`\\b${f}\\b`, "g")) || []).length, 0);
  const wpm = seconds > 3 && words ? Math.round((words / seconds) * 60) : null;
  let score = 0;
  if (words) {
    score = Math.min(60, Math.round((words / 90) * 60)); // length
    score += Math.max(0, 25 - fillers * 6); // fewer fillers
    score += wpm ? (wpm >= 110 && wpm <= 170 ? 15 : 7) : 10; // pace
  }
  let tip = "Bolna shuru karo, phir yahan live feedback milega.";
  if (words) {
    if (words < 40) tip = "Answer thoda chhota hai. Ek example ya achievement add karo, 60–100 words ideal hain.";
    else if (fillers > 2) tip = `Tumne ${fillers} filler words use kiye. Beech mein ruk kar sochna filler se behtar lagta hai.`;
    else if (wpm && wpm > 175) tip = "Speed thodi tez hai. Thoda slow bologe to confident lagega.";
    else if (wpm && wpm < 100) tip = "Pace dheema hai. Thodi energy ke saath bolo.";
    else tip = "Badhiya! Clear, structured aur achhi length ka answer hai.";
  }
  return { words, fillers, wpm, score, tip };
}

function MockInterview({ questions: QUESTIONS = DEFAULT_QUESTIONS }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState(() => QUESTIONS.map(() => ""));
  const [scores, setScores] = useState(QUESTIONS.map(() => null));
  const [seconds, setSeconds] = useState(QUESTIONS.map(() => 0));
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [typed, setTyped] = useState("");
  const recRef = useRef(null);
  const baseRef = useRef("");

  // the proctor shell pauses the interview: stop recording and speech at once
  useEffect(() => {
    const stop = () => {
      recRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
    window.addEventListener("interview-pause", stop);
    return () => window.removeEventListener("interview-pause", stop);
  }, []);
  const [feedback, setFeedback] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const question = QUESTIONS[index];
  const attemptedScores = scores.filter(score => score !== null);

  const averageScore = attemptedScores.length
    ? Math.round(attemptedScores.reduce((sum, score) => sum + score, 0) / attemptedScores.length)
    : 0;
  const performance =
    averageScore >= 80 ? "Excellent" :
      averageScore >= 60 ? "Good" :
        averageScore >= 40 ? "Average" :
          "Needs Improvement";
  const strengths = scores
    .map((score, i) => score !== null && score >= 70 ? QUESTIONS[i] : null)
    .filter(Boolean);

  const weakAreas = scores
    .map((score, i) => score !== null && score < 70 ? QUESTIONS[i] : null)
    .filter(Boolean);
  const answer = answers[index];
  const secs = seconds[index];

  // typing effect for the question
  useEffect(() => {
    setTyped("");
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setTyped(question.slice(0, i));
      if (i >= question.length) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [question]);

  // timer runs only while listening
  useEffect(() => {
    if (!listening) return;
    const id = setInterval(
      () => setSeconds((s) => s.map((v, i) => (i === index ? v + 1 : v))),
      1000
    );
    return () => clearInterval(id);
  }, [listening, index]);

  // cleanup on unmount
  useEffect(
    () => () => {
      recRef.current?.stop();
      window.speechSynthesis?.cancel();
    },
    []
  );

  const setAnswer = (val) => setAnswers((a) => a.map((v, i) => (i === index ? val : v)));

  // AI question ko voice mein bolna
  const speakQuestion = () => {
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(question);
    speech.lang = "en-US";
    speech.onstart = () => setSpeaking(true);
    speech.onend = () => setSpeaking(false);
    speech.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(speech);
  };

  const stopListening = () => recRef.current?.stop();

  // Microphone se answer lena
  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Please use Google Chrome browser.");
      return;
    }
    window.speechSynthesis.cancel();
    setSpeaking(false);

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    baseRef.current = answer ? answer.trim() + " " : "";

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let text = "";
      for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
      setAnswer(baseRef.current + text);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recRef.current = recognition;
    recognition.start();
  };

  const go = (i) => {
    recRef.current?.stop();
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setIndex(i);
  };
  const evaluateAnswer = async () => {
    if (!answer.trim()) {
      alert("Please give an answer first.");
      return;
    }

    setEvaluating(true);
    setFeedback("");

    try {
      const data = await api.post("/ai/evaluate-answer/", { question, answer });

      setFeedback(data.feedback);
      const scoreMatch = data.feedback.match(/(\d{1,3})\s*\/\s*100/);
      const newScore = data.evaluation?.score ?? (scoreMatch ? Number(scoreMatch[1]) : null);

      if (newScore !== null) {
        setScores((prev) => prev.map((score, i) => (i === index ? newScore : score)));
      }

    } catch (error) {
      alert(error.message);
    } finally {
      setEvaluating(false);
    }
  };
  const stats = useMemo(() => analyze(answer, secs), [answer, secs]);
  const R = 24;
  const C = 2 * Math.PI * R;
  const answered = answers.filter((a) => a.trim()).length;
  const mode = listening ? "listening" : speaking ? "speaking" : "";
  const statusText = listening ? "Listening to you…" : speaking ? "Interviewer is speaking…" : "Ready when you are";

  return (
    <div className="mi">
      <style>{css}</style>
      <div className="mi-aurora" aria-hidden="true"><span /><span /><span /></div>
      <div className="mi-grid" aria-hidden="true" />

      <div className="mi-shell">
        <aside className="mi-glass mi-side">
          <h1 className="mi-brand">Interview<b>AI</b></h1>
          <small>{answered} of {QUESTIONS.length} answered</small>
          {QUESTIONS.map((q, i) => (
            <button
              key={q}
              className={`mi-step ${i === index ? "on" : ""} ${answers[i].trim() ? "done" : ""}`}
              onClick={() => go(i)}
              aria-label={`Question ${i + 1}`}
            >
              <span className="mi-dot">{answers[i].trim() ? "✓" : i + 1}</span>
              <span className="t">{q}</span>
            </button>
          ))}
        </aside>

        <main className="mi-glass mi-main">
          <div className="mi-top">
            <span>Question {index + 1} of {QUESTIONS.length}</span>
            <span className={`mi-timer ${listening ? "rec" : ""}`}>{fmt(secs)}</span>
          </div>
          <div className="mi-bar"><i style={{ width: `${((index + 1) / QUESTIONS.length) * 100}%` }} /></div>

          <div className="mi-status" aria-live="polite">{statusText}</div>

          <p className="mi-q">
            {typed}
            {typed.length < question.length && <span className="mi-caret" />}
          </p>

          <div className="mi-actions">
            <button className="mi-btn" onClick={speakQuestion}>🔊 Listen question</button>
            {listening ? (
              <button className="mi-btn rec" onClick={stopListening}>
                <span className="mi-wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>
                Stop recording
              </button>
            ) : (
              <button className="mi-btn primary" onClick={startListening}>🎤 Speak answer</button>
            )}
          </div>

          <div className="mi-label">
            <span>Your answer</span>
            {answer && <button className="mi-btn" style={{ padding: "4px 12px", fontSize: 13 }} onClick={() => { setAnswer(""); setSeconds((s) => s.map((v, i) => (i === index ? 0 : v))); }}>Clear</button>}
          </div>
          <textarea
            className="mi-ta"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Your spoken answer will appear here. You can also type or edit it."
            rows={5}
          />

          <div className="mi-stats">
            <div className="mi-stat mi-score">
              <svg viewBox="0 0 58 58" aria-hidden="true">
                <circle cx="29" cy="29" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="5" />
                <circle cx="29" cy="29" r={R} fill="none" stroke="url(#g)" strokeWidth="5" strokeLinecap="round"
                  strokeDasharray={C} strokeDashoffset={C - (C * stats.score) / 100} style={{ transition: "stroke-dashoffset .6s" }} />
                <defs><linearGradient id="g"><stop offset="0" stopColor="#3FA386" /><stop offset="1" stopColor="#E3B341" /></linearGradient></defs>
              </svg>
              <em>{stats.score}</em>
              <span>Score</span>
            </div>
            <div className="mi-stat"><b>{stats.words}</b><span>Words</span></div>
            <div className="mi-stat"><b>{stats.fillers}</b><span>Filler words</span></div>
            <div className="mi-stat"><b>{stats.wpm ?? "–"}</b><span>Words / min</span></div>
          </div>
          <div className="mi-tip">💡 {stats.tip}</div>
          <button
            className={`mi-eval ${evaluating ? "busy" : ""}`}
            onClick={evaluateAnswer}
            disabled={evaluating || !answer.trim()}
          >
            {evaluating ? (
              <>
                <span className="mi-spinner" aria-hidden="true" />
                Evaluating...
              </>
            ) : (
              <>
                <span aria-hidden="true">✨</span>
                Evaluate Answer
              </>
            )}
          </button>

          {feedback && (
            <div className="mi-feedback">
              <h3>Gemini AI Feedback</h3>
              <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>
                {feedback}
              </pre>
            </div>
          )}
          {feedback && <FollowUp key={index} question={question} answer={answer} />}
          <button
            className="mi-btn primary"
            onClick={() => setShowSummary(true)}
          >
            View Interview Summary
          </button>
          <div className="mi-nav">
            <button className="mi-btn" disabled={index === 0} onClick={() => go(index - 1)}>← Previous</button>
            <button className="mi-btn primary" disabled={index === QUESTIONS.length - 1} onClick={() => go(index + 1)}>Next question →</button>
          </div>
          {showSummary && (
            <div className="mi-feedback">
              <h3>Interview Summary</h3>

              <p>Questions attempted: {attemptedScores.length} / {QUESTIONS.length}</p>

              <p>Average Score: {averageScore}/100</p>
              <p>Overall Performance: {performance}</p>
              <h3>Strengths</h3>

              {strengths.length > 0 ? (
                strengths.map((item, i) => <p key={i}>✓ {item}</p>)
              ) : (
                <p>No strengths identified yet.</p>
              )}
              <h3>Weak Areas</h3>

              {weakAreas.length > 0 ? (
                weakAreas.map((item, i) => <p key={i}>⚠ {item}</p>)
              ) : (
                <p>No weak areas identified yet.</p>
              )}
              <h3>Question-wise Scores</h3>

              {QUESTIONS.map((q, i) => (
                <div key={i}>
                  <p>Q{i + 1}: {q}</p>
                  <p>
                    Score: {scores[i] === null ? "Not evaluated" : `${scores[i]}/100`}
                  </p>
                </div>
              ))}

              {attemptedScores.length > 0 && (
                <InterviewReport
                  questions={QUESTIONS.filter((_, i) => scores[i] !== null)}
                />
              )}

              <button
                className="mi-btn primary"
                onClick={() => setShowSummary(false)}
              >
                Back to Interview
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// Step 1: choose a domain. Step 2: take the interview with those questions.
function ClassicFlow({ onBack }) {
  const [setup, setSetup] = useState(null);
  const [showNote, setShowNote] = useState(true);

  if (!setup) {
    return (
      <>
        <button onClick={onBack} style={{ position: "fixed", top: 12, left: 12, zIndex: 900, padding: "8px 14px", borderRadius: 99, border: "1px solid rgba(160,200,180,.4)", background: "#0D1410", color: "#EEF3EF", cursor: "pointer" }}>
          ← Back to Ananya
        </button>
        <InterviewSetup onStart={setSetup} />
      </>
    );
  }

  return (
    <>
      <style>{`.isu-note{position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:850;max-width:92vw;padding:10px 16px;border-radius:12px;  background:rgba(255,206,92,.14);border:1px solid rgba(255,206,92,.5);color:#ffe0a0;font:13px 'Space Grotesk',Arial,sans-serif;cursor:pointer}`}</style>
      {setup.source === "bank" && showNote && (
        <div className="isu-note" role="status" onClick={() => setShowNote(false)}>
          AI is not available right now, so standard {setup.label} questions are used. (click to hide)
        </div>
      )}
      <MockInterview key={setup.questions.join("|")} questions={setup.questions} />
    </>
  );
}

// Choose a round, then take a live interview with Ananya (classic question list is still available).
function InterviewFlow() {
  const [params] = useSearchParams();
  const jobId = Number(params.get("job"));
  // coming from a job's Prep kit: start the knowledge round for that job straight away
  const [config, setConfig] = useState(() =>
    jobId ? { round: "technical", level: "fresher", total: 6, request: { job_id: jobId }, label: params.get("title") || "This job" } : null,
  );
  const [classic, setClassic] = useState(false);

  if (classic) return <ClassicFlow onBack={() => setClassic(false)} />;
  if (!config) return <InterviewerSetup onStart={setConfig} onClassic={() => setClassic(true)} />;
  return <AIInterviewRoom config={config} onExit={() => setConfig(null)} />;
}

export default function MockInterviewPage() {
  // the interview belongs to a logged-in student account
  if (!localStorage.getItem("access_token")) return <Navigate to="/" replace />;
  if (localStorage.getItem("user_role") === "recruiter")
    return <Navigate to="/recruiter-dashboard" replace />;

  return (
    <ProctorGate>
      <InterviewFlow />
    </ProctorGate>
  );
}
