import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, clearSession } from "./api";

const LABEL = { applied: "Applied", shortlisted: "Shortlisted", offered: "Offer received", rejected: "Not selected" };
const fmt = (v) => new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const trend = (list) => (list.length >= 2 ? list[list.length - 1].score - list[0].score : null);

function Spark({ data, empty }) {
  if (data.length < 2) return <p className="d-muted">{empty}</p>;
  const w = 260, h = 70, step = w / (data.length - 1);
  const pts = data.map((d, i) => [i * step, h - 6 - (d.score / 100) * (h - 12)]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="d-spark" role="img" aria-label={`Scores: ${data.map((d) => d.score).join(", ")}`}>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="var(--brand)" />)}
    </svg>
  );
}

function Ring({ value, suffix = "%" }) {
  const R = 40, C = 2 * Math.PI * R;
  return (
    <div className="d-ring" role="img" aria-label={`${value}${suffix}`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="9" />
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--brand)" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C - (C * value) / 100} transform="rotate(-90 50 50)" />
      </svg>
      <b>{value}{suffix === "%" ? "%" : ""}</b>
    </div>
  );
}

function Stepper({ status }) {
  const steps = status === "rejected" ? ["applied", "rejected"] : ["applied", "shortlisted", "offered"];
  const at = steps.indexOf(status);
  return (
    <ol className="d-steps" aria-label={`Status: ${LABEL[status]}`}>
      {steps.map((s, i) => (
        <li key={s} className={`${i <= at ? "done" : ""} ${i === at ? "now" : ""} ${s === "rejected" ? "bad" : ""}`}>
          <i />{LABEL[s]}
        </li>
      ))}
    </ol>
  );
}

const Stat = ({ label, value, note }) => (
  <div className="d-card d-stat"><span>{label}</span><b>{value ?? "–"}</b><small>{note}</small></div>
);

export default function Dashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [form, setForm] = useState(null);
  const [saveMsg, setSaveMsg] = useState("");

  const load = useCallback(() => {
    api.get("/accounts/overview/").then((d) => { setData(d); setError(""); }).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (data && !form)
      setForm({ college: data.profile.college, course: data.profile.course, skills: data.profile.skills.join(", "), graduation_year: data.profile.graduation_year || "" });
  }, [data, form]);

  const askCoach = async () => {
    setPlanBusy(true);
    try { setPlan(await api.post("/ai/coach/")); } catch (e) { setError(e.message); } finally { setPlanBusy(false); }
  };
  const saveProfile = async (e) => {
    e.preventDefault();
    setSaveMsg("");
    try {
      await api.post("/accounts/profile/", { ...form, graduation_year: Number(form.graduation_year) });
      setSaveMsg("Saved."); load();
    } catch (err) { setSaveMsg(err.message); }
  };

  const s = data?.stats;
  const go = (path) => () => navigate(path);
  const nav = [["overview", "Overview"], ["applications", "My applications"], ["profile", "Profile & progress"]];
  const atsDelta = data ? trend(data.resume_scores) : null;
  const ivDelta = data ? trend(data.interview_scores) : null;
  const sign = (n) => (n > 0 ? `+${n}` : n);

  return (
    <div className="d-root">
      <style>{css}</style>
      <aside className="d-side">
        <div className="d-logo"><span>P</span>PlacementAI</div>
        <nav aria-label="Dashboard">
          {nav.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
          <hr />
          <button onClick={go("/jobs")}>Browse jobs</button>
          <button onClick={go("/mock-interview")}>Mock interview</button>
          <button onClick={go("/resume-analyzer")}>Resume analyzer</button>
          <button onClick={go("/roadmap")}>Career roadmap</button>
          <button onClick={go("/code-review")}>Code review</button>
        </nav>
        <button className="d-out" onClick={() => { clearSession(); navigate("/"); }}>Log out</button>
      </aside>

      <main className="d-main">
        <header className="d-head">
          <div>
            <p className="d-muted">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1>{tab === "overview" ? `Hello, ${data?.username || "there"}` : tab === "applications" ? "My applications" : "Profile & progress"}</h1>
          </div>
          <div className="d-avatar" title={data?.username}>{(data?.username?.[0] || "S").toUpperCase()}</div>
        </header>

        {error && <div className="d-error" role="alert">{error}</div>}
        {!data && !error && <p className="d-muted">Loading your dashboard…</p>}

        {data && tab === "overview" && (
          <>
            <section className="d-card d-ready">
              <div className="d-ready-ring">
                <Ring value={data.readiness.score} suffix="/100" />
                <small>out of 100</small>
              </div>
              <div className="d-ready-body">
                <p className="d-eyebrow">Placement readiness</p>
                <h2>{data.readiness.level}</h2>
                <div className="d-parts">
                  {data.readiness.parts.map((p) => (
                    <div key={p.key} className="d-part">
                      <span>{p.label}</span>
                      <div className="d-bar"><i style={{ width: `${p.score}%` }} /></div>
                      <b>{p.score}</b>
                    </div>
                  ))}
                </div>
                <p className="d-next"><b>Next step:</b> {data.readiness.next_step}</p>
              </div>
            </section>

            <div className="d-grid4">
              <Stat label="Applied" value={s.applied} note="jobs so far" />
              <Stat label="Shortlisted" value={s.shortlisted} note="by recruiters" />
              <Stat label="Offers" value={s.offers} note="received" />
              <Stat label="Interview score" value={s.avg_interview_score} note={s.interview_answers ? `avg of ${s.interview_answers} answers` : "no practice yet"} />
            </div>

            <div className="d-grid2">
              <section className="d-card">
                <div className="d-row"><h2>Your AI career coach</h2>
                  <button className="d-btn" onClick={askCoach} disabled={planBusy}>{planBusy ? "Thinking…" : plan ? "Refresh plan" : "Get my plan"}</button>
                </div>
                {!plan && <p className="d-muted">A personal plan built from your applications, resume score, interview practice and skill gaps.</p>}
                {plan && (
                  <>
                    <p className="d-headline">{plan.plan.headline}</p>
                    {plan.plan.focus.map((f) => (
                      <div key={f.title} className="d-focus"><b>{f.title}</b><p>{f.why}</p><small>→ {f.action}</small></div>
                    ))}
                    <h3>This week</h3>
                    <ul className="d-check">{plan.plan.this_week.map((t) => <li key={t}>{t}</li>)}</ul>
                    <small className="d-muted">{plan.source === "ai" ? "Written by AI from your data." : "Based on your data (AI is unavailable right now)."}</small>
                  </>
                )}
              </section>

              <div className="d-col">
                <section className="d-card">
                  <div className="d-row"><h2>Recent applications</h2><button className="d-link" onClick={() => setTab("applications")}>See all</button></div>
                  {data.applications.length === 0 && <p className="d-muted">You have not applied yet. <button className="d-link" onClick={go("/jobs")}>Browse jobs</button></p>}
                  {data.applications.slice(0, 3).map((a) => (
                    <div key={a.application_id} className="d-app-mini">
                      <div><b>{a.job_title}</b><small>{a.company}</small></div>
                      <span className={`d-chip ${a.status}`}>{LABEL[a.status]}</span>
                    </div>
                  ))}
                </section>
                <section className="d-card">
                  <h2>Skills worth learning</h2>
                  {data.skill_gaps.length === 0 ? <p className="d-muted">Add your skills in your profile to see which ones jobs ask for.</p> : (
                    <div className="d-chips">{data.skill_gaps.map((g) => <span key={g.skill} className="d-chip gap">{g.skill} <em>{g.jobs}</em></span>)}</div>
                  )}
                </section>
              </div>
            </div>
          </>
        )}

        {data && tab === "applications" && (
          <div className="d-list">
            {data.applications.length === 0 && (
              <section className="d-card d-empty"><h2>No applications yet</h2><p className="d-muted">Apply to jobs and track every step here: applied, shortlisted, offer.</p>
                <button className="d-btn" onClick={go("/jobs")}>Browse jobs</button></section>
            )}
            {data.applications.map((a) => (
              <section key={a.application_id} className="d-card d-app">
                <div className="d-row"><div><h2>{a.job_title}</h2><p className="d-muted">{a.company} · {a.location} · applied {fmt(a.applied_at)}</p></div>
                  <span className={`d-chip ${a.status}`}>{LABEL[a.status]}</span></div>
                <Stepper status={a.status} />
                <div className="d-match"><div className="d-bar"><i style={{ width: `${a.match_percentage}%` }} /></div><span>{Math.round(a.match_percentage)}% skill match</span></div>
                {a.missing_skills.length > 0 && <p className="d-muted">To improve your chances, learn: {a.missing_skills.map((m) => <span key={m} className="d-chip gap">{m}</span>)}</p>}
                {a.status !== "applied" && <small className="d-muted">Last update {fmt(a.updated_at)}</small>}
              </section>
            ))}
          </div>
        )}

        {data && tab === "profile" && form && (
          <div className="d-grid2">
            <form className="d-card" onSubmit={saveProfile}>
              <h2>Your details</h2>
              {[["college", "College"], ["course", "Course"], ["graduation_year", "Graduation year"]].map(([k, l]) => (
                <label key={k} className="d-field"><span>{l}</span>
                  <input value={form[k]} type={k === "graduation_year" ? "number" : "text"} required onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>
              ))}
              <label className="d-field"><span>Skills (comma separated)</span>
                <textarea rows={3} required value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} /></label>
              <div className="d-row"><button className="d-btn" type="submit">Save profile</button>{saveMsg && <small role="status">{saveMsg}</small>}</div>
            </form>

            <div className="d-col">
              <section className="d-card d-complete"><Ring value={data.profile.completeness} />
                <div><h2>Profile strength</h2><p className="d-muted">Complete your details, scan a resume, practise an interview and apply to a job to reach 100%.</p></div></section>
              <section className="d-card"><div className="d-row"><h2>Resume ATS score</h2>{atsDelta !== null && <span className={`d-delta ${atsDelta >= 0 ? "up" : "down"}`}>{sign(atsDelta)} since first scan</span>}</div>
                <Spark data={data.resume_scores} empty="Scan your resume twice to see your progress." />
                {s.latest_ats_score !== null && <p className="d-muted">Latest: {s.latest_ats_score}/100</p>}</section>
              <section className="d-card"><div className="d-row"><h2>Interview answers</h2>{ivDelta !== null && <span className={`d-delta ${ivDelta >= 0 ? "up" : "down"}`}>{sign(ivDelta)} since first answer</span>}</div>
                <Spark data={data.interview_scores} empty="Answer a few mock interview questions to see your progress." />
                {s.avg_interview_score !== null && <p className="d-muted">Average: {s.avg_interview_score}/100</p>}</section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@500;700&family=Inter:wght@400;500;600&display=swap');
.d-root{--paper:#F5F3EE;--card:#fff;--ink:#1A1F1C;--muted:#6B7280;--line:#E6E2D9;--brand:#1F6F5C;--soft:#E3F0EB;--amber:#B9770E;--red:#B4372E;
  min-height:100vh;display:grid;grid-template-columns:240px 1fr;background:var(--paper);color:var(--ink);font-family:Inter,sans-serif}
.d-root *{box-sizing:border-box}
.d-side{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:18px;padding:24px 16px;background:#15201B;color:#E8EFEA}
.d-logo{display:flex;align-items:center;gap:10px;font:700 18px Sora,sans-serif;padding:0 8px}
.d-logo span{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:#3FA386;color:#08130E}
.d-side nav{display:flex;flex-direction:column;gap:4px;flex:1}
.d-side hr{border:none;border-top:1px solid #2A3A32;margin:10px 0}
.d-side button{background:none;border:none;color:#B9C7BF;text-align:left;padding:11px 12px;border-radius:10px;cursor:pointer;font:500 14px Inter,sans-serif}
.d-side button:hover{background:#1E2C25;color:#fff}
.d-side button.on{background:#27402F;color:#fff}
.d-out{border:1px solid #2A3A32!important;text-align:center!important}
.d-main{padding:32px 40px 60px;max-width:1180px;width:100%}
.d-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
.d-head h1{margin:2px 0 0;font:700 30px Sora,sans-serif}
.d-avatar{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--brand);color:#fff;font:600 18px Sora}
.d-muted{color:var(--muted);font-size:14px;margin:4px 0}
.d-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px}
.d-card h2{margin:0;font:600 17px Sora,sans-serif}
.d-card h3{margin:18px 0 6px;font-size:14px}
.d-grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:16px}
.d-grid2{display:grid;grid-template-columns:1.2fr 1fr;gap:16px;align-items:start}
.d-col,.d-list{display:grid;gap:16px}
.d-ready{display:flex;gap:28px;align-items:center;margin-bottom:16px;background:linear-gradient(135deg,#fff,#EEF6F2)}
.d-ready-ring{display:grid;justify-items:center;gap:4px;flex:none}
.d-ready-ring .d-ring{width:132px;height:132px}.d-ready-ring .d-ring b{font-size:30px}
.d-ready-ring small{color:var(--muted)}
.d-ready-body{flex:1}
.d-ready-body h2{font:700 24px Sora,sans-serif;margin:2px 0 14px}
.d-eyebrow{margin:0;color:var(--brand);font:600 12px Inter;letter-spacing:.1em;text-transform:uppercase}
.d-parts{display:grid;gap:9px}
.d-part{display:grid;grid-template-columns:130px 1fr 34px;align-items:center;gap:12px;font-size:13px;color:var(--muted)}
.d-part b{color:var(--ink);text-align:right}
.d-next{margin:16px 0 0;padding:10px 14px;border-radius:10px;background:var(--soft);font-size:14px}
.d-stat span{color:var(--muted);font-size:13px}
.d-stat b{display:block;font:700 34px Sora,sans-serif;margin:4px 0 2px;color:var(--brand)}
.d-stat small{color:var(--muted)}
.d-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.d-btn{background:var(--brand);color:#fff;border:none;border-radius:10px;padding:10px 18px;cursor:pointer;font:600 14px Inter,sans-serif}
.d-btn:hover:not(:disabled){filter:brightness(1.1)}
.d-btn:disabled{opacity:.6;cursor:wait}
.d-link{background:none;border:none;color:var(--brand);cursor:pointer;font:600 14px Inter;padding:0}
.d-btn:focus-visible,.d-link:focus-visible,.d-side button:focus-visible{outline:2px solid #3FA386;outline-offset:2px}
.d-headline{font:500 16px/1.5 Sora,sans-serif;margin:14px 0}
.d-focus{padding:14px;margin:10px 0;border-radius:12px;background:var(--soft)}
.d-focus p{margin:4px 0;font-size:14px}.d-focus small{color:var(--brand);font-weight:600}
.d-check{margin:0;padding-left:20px;line-height:1.8;font-size:14px}
.d-app-mini{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.d-app-mini:last-child{border:none}.d-app-mini small{display:block;color:var(--muted)}
.d-chip{display:inline-block;padding:3px 11px;border-radius:99px;font-size:12px;font-weight:600;background:#EEE;color:#444;margin:2px 4px 2px 0}
.d-chip.applied{background:#EEF1F4;color:#475569}.d-chip.shortlisted{background:#FDF1D8;color:var(--amber)}
.d-chip.offered{background:#DDF3E8;color:#157347}.d-chip.rejected{background:#FBE4E1;color:var(--red)}
.d-chip.gap{background:var(--soft);color:var(--brand)}.d-chip em{font-style:normal;opacity:.7;margin-left:4px}
.d-chips{display:flex;flex-wrap:wrap;margin-top:10px}
.d-steps{display:flex;list-style:none;padding:0;margin:18px 0 14px}
.d-steps li{flex:1;position:relative;font-size:13px;color:var(--muted);padding-top:22px}
.d-steps li i{position:absolute;top:0;left:0;width:14px;height:14px;border-radius:50%;background:var(--line);z-index:1}
.d-steps li::before{content:"";position:absolute;top:6px;left:14px;right:0;height:2px;background:var(--line)}
.d-steps li:last-child::before{display:none}
.d-steps li.done i{background:var(--brand)}.d-steps li.done::before{background:var(--brand)}
.d-steps li.done{color:var(--ink)}.d-steps li.now{font-weight:600}
.d-steps li.bad i{background:var(--red)}.d-steps li.bad{color:var(--red)}
.d-match{display:flex;align-items:center;gap:12px;font-size:13px;color:var(--muted);margin:8px 0}
.d-bar{flex:1;height:7px;border-radius:7px;background:var(--line);overflow:hidden}
.d-bar i{display:block;height:100%;background:var(--brand)}
.d-field{display:flex;flex-direction:column;gap:6px;margin:14px 0;font-size:13px;color:var(--muted)}
.d-field input,.d-field textarea{padding:11px 13px;border-radius:10px;border:1px solid var(--line);background:#FBFAF7;font:15px Inter;color:var(--ink)}
.d-field input:focus,.d-field textarea:focus{outline:2px solid var(--brand);border-color:transparent}
.d-complete{display:flex;gap:18px;align-items:center}
.d-ring{position:relative;width:96px;height:96px;flex:none;display:grid;place-items:center}
.d-ring svg{position:absolute;inset:0}.d-ring b{font:700 20px Sora}
.d-spark{width:100%;height:auto;margin:10px 0 2px}
.d-delta{font-size:12px;font-weight:600;padding:3px 10px;border-radius:99px}
.d-delta.up{background:#DDF3E8;color:#157347}.d-delta.down{background:#FBE4E1;color:var(--red)}
.d-error{margin-bottom:16px;padding:12px 16px;border-radius:12px;background:#FBE4E1;color:var(--red)}
.d-empty{text-align:center;padding:40px}.d-empty .d-btn{margin-top:14px}
@media (max-width:900px){
  .d-ready{flex-direction:column;align-items:stretch}.d-part{grid-template-columns:104px 1fr 30px}
  .d-root{grid-template-columns:1fr}
  .d-side{position:static;height:auto;flex-direction:row;align-items:center;overflow-x:auto;padding:12px}
  .d-side nav{flex-direction:row;flex:none}.d-side hr,.d-logo{display:none}.d-side button{white-space:nowrap}
  .d-main{padding:20px 16px 50px}.d-grid4{grid-template-columns:repeat(2,1fr)}.d-grid2{grid-template-columns:1fr}
}
`;
