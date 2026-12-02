import { useEffect, useRef, useState } from "react";
import { api } from "./api";

const HIDE_ON = ["/", "/mock-interview"]; // never during an interview
const SUGGESTIONS = [
  "Which job fits me best?",
  "How do I raise my readiness score?",
  "Make me a 4-week learning plan",
  "Help me prepare for an HR round",
];

function usePath() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const timer = setInterval(() => setPath(window.location.pathname), 400);
    return () => clearInterval(timer);
  }, []);
  return path;
}

export default function AssistantWidget() {
  const path = usePath();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! I know your profile, applications and scores. Ask me anything about jobs, your resume or interviews." },
  ]);
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, open, busy]);

  const student = localStorage.getItem("access_token") && localStorage.getItem("user_role") === "student";
  if (!student || HIDE_ON.includes(path)) return null;

  const send = async (content) => {
    const question = content.trim();
    if (!question || busy) return;
    const next = [...messages, { role: "user", content: question }];
    setMessages(next);
    setText("");
    setError("");
    setBusy(true);
    try {
      // the first greeting is ours, not part of the conversation
      const data = await api.post("/ai/assistant/", { messages: next.slice(1), page: path.replace("/", "") || "home" });
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="aw">
      <style>{css}</style>
      {open && (
        <section className="aw-panel" role="dialog" aria-label="AI career assistant">
          <header>
            <div><b>AI career assistant</b><small>Knows your profile and the open jobs</small></div>
            <button onClick={() => setOpen(false)} aria-label="Close assistant">×</button>
          </header>
          <div className="aw-msgs" aria-live="polite">
            {messages.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}
            {busy && <p className="assistant aw-typing">Thinking…</p>}
            {messages.length === 1 && (
              <div className="aw-chips">{SUGGESTIONS.map((q) => <button key={q} onClick={() => send(q)}>{q}</button>)}</div>
            )}
            {error && <p className="aw-error" role="alert">{error}</p>}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask anything…" maxLength={1000} aria-label="Your message" />
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
        </section>
      )}
      <button className="aw-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close assistant" : "Open AI assistant"}>
        {open ? "×" : "AI"}
      </button>
    </div>
  );
}

const css = `
.aw{position:fixed;right:20px;bottom:20px;z-index:900;font-family:Inter,sans-serif}
.aw *{box-sizing:border-box}
.aw-fab{width:56px;height:56px;border-radius:50%;border:none;cursor:pointer;background:#1F6F5C;color:#fff;font:700 17px Sora,Inter,sans-serif;box-shadow:0 8px 24px rgba(31,111,92,.4)}
.aw-fab:hover{filter:brightness(1.1)}
.aw-panel{position:absolute;right:0;bottom:70px;width:370px;max-width:calc(100vw - 32px);height:520px;max-height:calc(100vh - 110px);display:flex;flex-direction:column;
  background:#fff;border:1px solid #E6E2D9;border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.18);overflow:hidden;color:#1A1F1C}
.aw-panel header{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:#15201B;color:#fff}
.aw-panel header small{display:block;color:#9DB2A7;font-size:12px;margin-top:2px}
.aw-panel header button{background:none;border:none;color:#fff;font-size:24px;cursor:pointer;line-height:1}
.aw-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#F5F3EE}
.aw-msgs p{margin:0;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.55;max-width:88%;white-space:pre-wrap}
.aw-msgs .assistant{background:#fff;border:1px solid #E6E2D9;align-self:flex-start}
.aw-msgs .user{background:#1F6F5C;color:#fff;align-self:flex-end}
.aw-typing{color:#6B7280}
.aw-error{background:#FBE4E1!important;color:#B4372E;align-self:stretch;max-width:100%!important}
.aw-chips{display:flex;flex-wrap:wrap;gap:8px}
.aw-chips button{padding:7px 12px;border-radius:99px;border:1px solid #1F6F5C;background:#fff;color:#1F6F5C;cursor:pointer;font:500 13px Inter,sans-serif}
.aw-chips button:hover{background:#E3F0EB}
.aw-panel form{display:flex;gap:8px;padding:10px;border-top:1px solid #E6E2D9;background:#fff}
.aw-panel input{flex:1;padding:10px 12px;border:1px solid #D8D3C7;border-radius:10px;font:14px Inter,sans-serif}
.aw-panel form button{padding:0 16px;border:none;border-radius:10px;background:#1F6F5C;color:#fff;font:600 14px Inter;cursor:pointer}
.aw-panel form button:disabled{opacity:.45;cursor:not-allowed}
.aw button:focus-visible,.aw input:focus-visible{outline:2px solid #3FA386;outline-offset:2px}
`;
