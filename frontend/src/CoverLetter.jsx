import { useState } from "react";
import { X, Sparkles, Copy, Download, RefreshCw, Check } from "lucide-react";
import { api } from "./api";

const TONES = [
  { key: "professional", label: "Professional" },
  { key: "friendly", label: "Friendly" },
  { key: "confident", label: "Confident" },
];

// AI cover letter for one job. Opened from a job card on the Jobs page.
export default function CoverLetter({ job, onClose }) {
  const [tone, setTone] = useState("professional");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [letter, setLetter] = useState("");
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    setLoading(true);
    setError("");
    setCopied(false);
    try {
      const data = await api.post("/ai/cover-letter/", { job_id: job.id, tone, note });
      setResult(data);
      setLetter(data.letter);
    } catch (err) {
      setError(
        err.status === 403
          ? "Cover letters are only available for student accounts."
          : err.status === 429
          ? "You have used the AI limit for now. Please try again later."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Select the text and copy it manually.");
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([letter], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cover-letter-${job.company}-${job.title}`.replace(/[^\w-]+/g, "_") + ".txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={s.backdrop} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cover letter">
        <div style={s.header}>
          <div>
            <h2 style={s.title}>AI Cover Letter</h2>
            <p style={s.sub}>
              {job.title} at {job.company}
            </p>
          </div>
          <button style={s.iconBtn} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={s.row}>
          {TONES.map((t) => (
            <button
              key={t.key}
              onClick={() => setTone(t.key)}
              style={{ ...s.chip, ...(tone === t.key ? s.chipOn : {}) }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <textarea
          style={s.note}
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional: a project or point you want mentioned (e.g. I built a blog API in Django)"
        />

        <button style={s.primary} onClick={generate} disabled={loading}>
          {result ? <RefreshCw size={16} /> : <Sparkles size={16} />}
          {loading ? "Writing..." : result ? "Write again" : "Write my cover letter"}
        </button>

        {error && <p style={s.error}>{error}</p>}

        {result && (
          <>
            {result.source === "template" && (
              <p style={s.hint}>
                AI is not available right now, so this is a basic template. Edit it before sending.
              </p>
            )}
            {!result.used_resume && (
              <p style={s.hint}>Tip: scan your resume in the Resume Analyzer for a more personal letter.</p>
            )}

            <p style={s.label}>Subject</p>
            <p style={s.subject}>{result.subject}</p>

            <p style={s.label}>Letter (you can edit it)</p>
            <textarea style={s.letter} rows={14} value={letter} onChange={(e) => setLetter(e.target.value)} />

            {(result.matched_skills.length > 0 || result.missing_skills.length > 0) && (
              <div style={s.skills}>
                {result.matched_skills.map((k) => (
                  <span key={k} style={{ ...s.tag, ...s.have }}>{k}</span>
                ))}
                {result.missing_skills.map((k) => (
                  <span key={k} style={{ ...s.tag, ...s.miss }}>missing: {k}</span>
                ))}
              </div>
            )}

            <div style={s.row}>
              <button style={s.secondary} onClick={copy}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button style={s.secondary} onClick={download}>
                <Download size={16} />
                Download .txt
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const s = {
  backdrop: {
    position: "fixed", inset: 0, background: "rgba(5,8,18,0.75)", zIndex: 1000,
    display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
  },
  modal: {
    width: "100%", maxWidth: 640, maxHeight: "90vh", overflowY: "auto",
    background: "#111830", color: "#EDF1F8", border: "1px solid #25304f",
    borderRadius: 16, padding: 24, display: "flex", flexDirection: "column", gap: 12,
  },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  title: { margin: 0, fontSize: 20 },
  sub: { margin: "4px 0 0", color: "#9aa6c4", fontSize: 14 },
  iconBtn: { background: "transparent", border: "none", color: "#9aa6c4", cursor: "pointer" },
  row: { display: "flex", gap: 8, flexWrap: "wrap" },
  chip: {
    padding: "6px 14px", borderRadius: 999, border: "1px solid #25304f",
    background: "transparent", color: "#c8d1e8", cursor: "pointer", fontSize: 13,
  },
  chipOn: { background: "#F2B84B", color: "#0A0F1E", border: "1px solid #F2B84B", fontWeight: 600 },
  note: {
    background: "#0A0F1E", color: "#EDF1F8", border: "1px solid #25304f",
    borderRadius: 10, padding: 10, fontSize: 14, resize: "vertical", fontFamily: "inherit",
  },
  primary: {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    padding: "10px 16px", borderRadius: 10, border: "none", cursor: "pointer",
    background: "#F2B84B", color: "#0A0F1E", fontWeight: 700, fontSize: 14,
  },
  secondary: {
    display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10,
    border: "1px solid #25304f", background: "transparent", color: "#EDF1F8",
    cursor: "pointer", fontSize: 13,
  },
  error: { margin: 0, color: "#ff8a8a", fontSize: 14 },
  hint: { margin: 0, color: "#9aa6c4", fontSize: 13 },
  label: { margin: "4px 0 0", color: "#9aa6c4", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  subject: { margin: 0, fontWeight: 600 },
  letter: {
    background: "#0A0F1E", color: "#EDF1F8", border: "1px solid #25304f", borderRadius: 10,
    padding: 12, fontSize: 14, lineHeight: 1.6, resize: "vertical", fontFamily: "inherit",
  },
  skills: { display: "flex", gap: 6, flexWrap: "wrap" },
  tag: { fontSize: 12, padding: "3px 10px", borderRadius: 999 },
  have: { background: "rgba(80,200,140,0.15)", color: "#6fdca8" },
  miss: { background: "rgba(255,138,138,0.12)", color: "#ff9d9d" },
};
