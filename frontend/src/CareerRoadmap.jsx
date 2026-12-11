import { useEffect, useState } from "react";
import { api } from "./api";
import { Crumbs, ScoreRing } from "./gx";
import { gxCss, scoreColor } from "./gxStyle";

const WEEK_CHOICES = [4, 8, 12, 16, 24];
const LPA_CHOICES = [6, 10, 15, 20, 30];
const CAT = { skill: "📘", dsa: "🧩", project: "🛠️", revision: "🔁", interview: "🎤" };
const DAYS = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];

function Setup({ info, busy, error, onCreate }) {
  const [form, setForm] = useState({ target_lpa: 20, role: "", weeks: 12, hours_per_day: 2, level: "beginner" });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <div className="gx-card">
      <h2>Set your target</h2>
      <label className="gx-label" htmlFor="lpa">Target salary (LPA)</label>
      <div className="gx-row">
        {LPA_CHOICES.map((n) => (
          <button key={n} className={`gx-chipbtn ${form.target_lpa === n ? "on" : ""}`} onClick={() => set("target_lpa", n)}>{n} LPA</button>
        ))}
        <input id="lpa" className="gx-input" style={{ width: 110 }} type="number" min="2" max="100" step="0.5"
          value={form.target_lpa} onChange={(e) => set("target_lpa", e.target.value)} />
      </div>

      <label className="gx-label" htmlFor="role">Target role</label>
      <select id="role" value={form.role} onChange={(e) => set("role", e.target.value)}>
        <option value="">Auto: {info.suggested_role} (from your skills)</option>
        {info.roles.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>

      <div className="gx-grid">
        <div>
          <span className="gx-label">Time to prepare</span>
          <div className="gx-row">
            {WEEK_CHOICES.map((w) => (
              <button key={w} className={`gx-chipbtn ${form.weeks === w ? "on" : ""}`} onClick={() => set("weeks", w)}>{w} weeks</button>
            ))}
          </div>
        </div>
        <div>
          <label className="gx-label" htmlFor="hrs">Study time per day: {form.hours_per_day} hours</label>
          <input id="hrs" type="range" min="1" max="8" step="0.5" style={{ width: "100%", accentColor: "#1F6F5C" }}
            value={form.hours_per_day} onChange={(e) => set("hours_per_day", Number(e.target.value))} />
        </div>
      </div>

      <span className="gx-label">Where are you now?</span>
      <div className="gx-row">
        {[["beginner", "Beginner"], ["intermediate", "Some DSA and projects"], ["advanced", "Strong, need polish"]].map(([k, l]) => (
          <button key={k} className={`gx-chipbtn ${form.level === k ? "on" : ""}`} onClick={() => set("level", k)}>{l}</button>
        ))}
      </div>

      {error && <div className="gx-err" role="alert">{error}</div>}
      <button className="gx-btn wide" disabled={busy} onClick={() => onCreate(form)}>
        {busy ? "Building your roadmap…" : "Generate my roadmap →"}
      </button>
      <p className="gx-muted">Your skills, your resume and your code reviews are used to personalise the plan.</p>
    </div>
  );
}

function Today({ plan, week, setWeek, toggle, pending }) {
  const tasks = plan.tasks.filter((t) => t.week === week);
  const summary = plan.weeks[week - 1];
  const byDay = DAYS.map((_, i) => tasks.filter((t) => t.day === i + 1));
  return (
    <>
      <div className="gx-row" style={{ margin: "16px 0", overflowX: "auto", flexWrap: "nowrap", paddingBottom: 6 }}>
        {plan.weeks.map((w) => (
          <button key={w.week} className={`gx-week ${w.status} ${w.week === week ? "on" : ""}`} onClick={() => setWeek(w.week)}>
            Week {w.week}<small>{w.percent}%</small>
          </button>
        ))}
      </div>
      <div className="gx-card" style={{ marginTop: 0 }}>
        <div className="gx-between">
          <h2 style={{ margin: 0 }}>Week {week}: {summary.theme}</h2>
          <span className="gx-muted">{summary.done} of {summary.total} done, {summary.hours_done} hours</span>
        </div>
        {byDay.map((list, i) => list.length > 0 && (
          <div key={DAYS[i]}>
            <div className="gx-day">{DAYS[i]}</div>
            {list.map((t) => (
              <label key={t.id} className={`gx-task ${t.done ? "done" : ""}`}>
                <input type="checkbox" checked={t.done} disabled={pending === t.id} onChange={(e) => toggle(t.id, e.target.checked)} />
                <div>
                  <div className="t">{CAT[t.category]} {t.title} <span className="gx-muted">({t.hours}h)</span></div>
                  {t.detail && <div className="d">{t.detail}</div>}
                </div>
              </label>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function Overview({ plan, setWeek, setTab }) {
  return (
    <div className="gx-card" style={{ marginTop: 16 }}>
      <h2>Weekly progress</h2>
      {plan.weeks.map((w) => (
        <button key={w.week} onClick={() => { setWeek(w.week); setTab("week"); }}
          style={{ all: "unset", display: "block", width: "100%", cursor: "pointer", margin: "12px 0" }}>
          <div className="gx-between" style={{ fontSize: 14 }}>
            <span><b>Week {w.week}</b> <span className="gx-muted">{w.theme}</span></span>
            <span className={`gx-chip ${w.status === "complete" ? "good" : w.status === "behind" ? "bad" : "plain"}`} style={{ margin: 0 }}>
              {w.status === "complete" ? "Complete" : w.status === "behind" ? "Behind" : w.status === "current" ? "This week" : "Upcoming"} · {w.percent}%
            </span>
          </div>
          <div className="gx-bar" style={{ marginTop: 6 }}><i style={{ width: `${w.percent}%`, background: w.status === "behind" ? "#B4372E" : undefined }} /></div>
        </button>
      ))}
    </div>
  );
}

function Report({ plan }) {
  const r = plan.report;
  return (
    <>
      <div className="gx-card">
        <h2>Reality check <span className="gx-chip plain" style={{ marginLeft: 8 }}>{r.tier}</span></h2>
        <p style={{ lineHeight: 1.7, margin: 0 }}>{r.reality_check}</p>
        <p className="gx-muted">About {r.hours_needed} hours needed, {r.hours_available} available in this plan.
          {r.suggested_weeks && <> A safer plan is {r.suggested_weeks} weeks.</>}</p>
        {r.source === "rules" && <p className="gx-muted">AI is not available, so this report is built from templates.</p>}
      </div>

      <div className="gx-grid">
        <div className="gx-card">
          <h2>Skills to learn</h2>
          {r.skills_to_learn.length === 0 && <p className="gx-muted">You already have the key skills. Focus on DSA and projects.</p>}
          {r.skills_to_learn.map((s) => (
            <p key={s.skill} style={{ margin: "8px 0" }}>
              <span className={`gx-chip ${s.priority === "must" ? "bad" : "warn"}`}>{s.skill}</span>
              <span className="gx-muted">{s.why}</span>
            </p>
          ))}
          {r.skills_have.length > 0 && <><h3>You already have</h3>{r.skills_have.map((s) => <span key={s} className="gx-chip good">{s}</span>)}</>}
        </div>

        <div className="gx-card">
          <h2>DSA topics</h2>
          <p className="gx-muted" style={{ marginTop: 0 }}>Aim for about {r.problem_target} problems in total.</p>
          <ol>
            {r.dsa_topics.map((d) => (
              <li key={d.topic}><b>{d.topic}</b> {d.from_code_review && <span className="gx-chip bad" style={{ margin: "0 0 0 4px" }}>weak in your code</span>}
                <div className="gx-muted">{d.note}</div></li>
            ))}
          </ol>
        </div>
      </div>

      <div className="gx-grid">
        <div className="gx-card">
          <h2>Projects to build</h2>
          {r.projects.map((p) => (
            <div key={p.title} style={{ margin: "10px 0" }}>
              <b>{p.title}</b>
              <div>{(p.skills || []).map((s) => <span key={s} className="gx-chip plain">{s}</span>)}</div>
              {p.why && <div className="gx-muted">{p.why}</div>}
            </div>
          ))}
        </div>
        <div className="gx-card">
          <h2>Milestones</h2>
          {r.milestones.map((m) => <p key={m.week + m.goal} style={{ margin: "10px 0" }}><b>Week {m.week}:</b> {m.goal}</p>)}
          <h3>Interview preparation</h3>
          <ul>{r.interview_prep.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </div>
    </>
  );
}

export default function CareerRoadmap() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("week");
  const [week, setWeek] = useState(1);
  const [pending, setPending] = useState(null);
  const [plan, setPlan] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    let off = false;
    api
      .get("/ai/roadmap/")
      .then((d) => {
        if (off) return;
        setInfo(d);
        setPlan(d.plan);
        if (d.plan) setWeek(d.plan.progress.current_week);
      })
      .catch((e) => !off && setError(e.message));
    return () => {
      off = true;
    };
  }, []);

  const create = async (form) => {
    setBusy(true);
    setError("");
    try {
      const d = await api.post("/ai/roadmap/create/", form);
      setPlan(d.plan);
      setWeek(1);
      setTab("week");
    } catch (e) {
      setError(e.status === 403 ? "The roadmap is only available for student accounts." : e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (id, done) => {
    setPending(id);
    try {
      const d = await api.post(`/ai/roadmap/tasks/${id}/`, { done });
      setPlan(d.plan);
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(null);
    }
  };

  const reset = async () => {
    try {
      await api.post("/ai/roadmap/reset/");
      setPlan(null);
      setConfirmReset(false);
    } catch (e) {
      setError(e.message);
    }
  };

  const p = plan?.progress;
  return (
    <div className="gx">
      <style>{gxCss}</style>
      <div className="gx-wrap">
        <Crumbs page="Career roadmap" />
        <p className="gx-eyebrow">AI powered</p>
        <h1>Career roadmap</h1>
        <p className="gx-sub">Pick a salary target. Get the skills, DSA topics and a daily plan to reach it, and track your progress every week.</p>

        {!info && !error && <p className="gx-muted">Loading…</p>}
        {error && <div className="gx-err" role="alert">{error}</div>}

        {info && !plan && <Setup info={info} busy={busy} error="" onCreate={create} />}

        {plan && (
          <>
            <div className="gx-card" style={{ marginTop: 0 }}>
              <div className="gx-row" style={{ gap: 24 }}>
                <ScoreRing value={p.percent} label="done" color={scoreColor(p.on_track ? 80 : 40)} />
                <div style={{ flex: 1, minWidth: 240 }}>
                  <h2 style={{ margin: 0 }}>{plan.target_lpa} LPA as {plan.role}</h2>
                  <p className="gx-muted" style={{ margin: "4px 0 10px" }}>{plan.weeks_total} weeks, {plan.hours_per_day} hours a day</p>
                  <p style={{ margin: 0, fontWeight: 500, color: p.on_track ? "#1F6F5C" : "#B4372E" }}>{p.message}</p>
                </div>
                <div className="gx-row" style={{ gap: 22 }}>
                  <div className="gx-stat"><b>{p.done}/{p.total}</b><span>tasks done</span></div>
                  <div className="gx-stat"><b>{p.streak}</b><span>day streak</span></div>
                  <div className="gx-stat"><b>{p.hours_done}</b><span>hours</span></div>
                  <div className="gx-stat"><b style={{ color: p.behind ? "#B4372E" : undefined }}>{p.behind}</b><span>behind</span></div>
                </div>
              </div>
            </div>

            <div className="gx-tabs" role="tablist">
              {[["week", "Daily plan"], ["weeks", "Weekly progress"], ["report", "Report"]].map(([k, l]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={`gx-tab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>

            {tab === "week" && <Today plan={plan} week={week} setWeek={setWeek} toggle={toggle} pending={pending} />}
            {tab === "weeks" && <Overview plan={plan} setWeek={setWeek} setTab={setTab} />}
            {tab === "report" && <Report plan={plan} />}

            <div style={{ marginTop: 28 }}>
              {!confirmReset ? (
                <button className="gx-btn ghost" onClick={() => setConfirmReset(true)}>Make a new roadmap</button>
              ) : (
                <div className="gx-note">
                  This replaces your current plan and its progress.
                  <div className="gx-row" style={{ marginTop: 10 }}>
                    <button className="gx-btn" onClick={reset}>Yes, start over</button>
                    <button className="gx-btn ghost" onClick={() => setConfirmReset(false)}>Keep my plan</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
