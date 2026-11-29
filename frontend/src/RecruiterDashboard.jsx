import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, clearSession } from "./api";

/* ---------- 3D tilt card (follows the cursor) ---------- */
function TiltCard({ children, className = "", max = 12, onClick }) {
  const ref = useRef(null);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * max}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * max}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <div
      ref={ref}
      className={`tilt ${className}`}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

/* ---------- animated number ---------- */
function CountUp({ to }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!to) return setN(0);
    let raf, start;
    const step = (t) => {
      start = start ?? t;
      const p = Math.min((t - start) / 900, 1);
      setN(Math.round(to * p));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

const STATUS_OPTIONS = [
  ["applied", "Applied"],
  ["shortlisted", "Shortlisted"],
  ["rejected", "Rejected"],
  ["offered", "Offer"],
];

const INTEGRITY_LABEL = {
  active: "In progress",
  completed: "Completed",
  terminated: "Terminated",
  abandoned: "Not finished",
};

const EVENT_LABEL = {
  left_window: "Left the interview window or tab",
  fullscreen_exit: "Exited full-screen mode",
  paste: "Tried to paste text",
  no_face: "Face not visible to the camera",
  multiple_faces: "More than one person seen by the camera",
  camera_off: "Turned the camera off",
  copy: "Copied text",
  context_menu: "Opened the right-click menu",
  offline: "Lost internet connection",
  monitor_off: "AI face check was not running (it could not load)",
};

const formatTime = (value) =>
  new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function RecruiterDashboard() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [jobsData, statsData] = await Promise.all([
        api.get("/jobs/mine/"),
        api.get("/jobs/stats/"),
      ]);
      setJobs(jobsData);
      setStats(statsData);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openApplicants = async (job) => {
    setSelected(job);
    setApplicants([]);
    setLoadingApplicants(true);
    setNotice("");
    try {
      setApplicants(await api.get(`/jobs/applicants/${job.id}/`));
    } catch (err) {
      setNotice(err.message);
    } finally {
      setLoadingApplicants(false);
    }
  };

  const changeStatus = async (application, status) => {
    try {
      await api.patch(`/jobs/applications/${application.application_id}/status/`, { status });
      setApplicants((list) =>
        list.map((a) =>
          a.application_id === application.application_id ? { ...a, status } : a
        )
      );
      setNotice(`${application.username} marked as ${status}.`);
      loadAll(); // refresh the numbers at the top
    } catch (err) {
      setNotice(err.message);
    }
  };

  const deleteJob = async (job) => {
    if (!window.confirm(`Delete "${job.title}"? Its applications will be deleted too.`)) return;
    try {
      await api.del(`/jobs/delete/${job.id}/`);
      if (selected?.id === job.id) {
        setSelected(null);
        setApplicants([]);
      }
      setNotice("Job deleted.");
      loadAll();
    } catch (err) {
      setNotice(err.message);
    }
  };

  const handleLogout = () => {
    clearSession();
    navigate("/");
  };

  const cards = [
    { label: "Total Jobs", value: stats?.jobs_posted ?? jobs.length, icon: "💼" },
    { label: "Total Applications", value: stats?.total_applicants ?? 0, icon: "📄" },
    { label: "Shortlisted", value: stats?.shortlisted ?? 0, icon: "⭐" },
    { label: "Offers", value: stats?.offers ?? 0, icon: "🎉" },
  ];

  return (
    <div className="rd-root">
      <style>{css}</style>

      <span className="orb orb-a" />
      <span className="orb orb-b" />
      <span className="grid-floor" />

      <header className="rd-header">
        <div className="brand">
          <span className="brand-mark">P</span>
          <h2>PlacementAI</h2>
        </div>
        <button className="btn-ghost" onClick={handleLogout}>
          Logout
        </button>
      </header>

      <main className="rd-main">
        <section className="hero">
          <div className="hero-text">
            <h1>Recruiter Dashboard</h1>
            <p className="subtitle">Manage jobs and find the right candidates.</p>
            <button className="btn-primary" onClick={() => navigate("/recruiter/post-job")}>
              + Post a Job
            </button>
          </div>

          <div className="scene" aria-hidden="true">
            <div className="cube">
              <div className="face f-front">AI</div>
              <div className="face f-back">Hire</div>
              <div className="face f-right">Jobs</div>
              <div className="face f-left">Talent</div>
              <div className="face f-top" />
              <div className="face f-bottom" />
            </div>
            <span className="shadow" />
          </div>
        </section>

        {error && <div className="rd-alert">{error}</div>}

        <div className="cards">
          {cards.map((s) => (
            <TiltCard key={s.label} className="card stat">
              <div className="lift">
                <span className="stat-icon">{s.icon}</span>
                <h3>{s.label}</h3>
                <h2 className="stat-value">
                  <CountUp to={s.value} />
                </h2>
              </div>
            </TiltCard>
          ))}
        </div>

        {notice && (
          <div className="rd-notice" role="status" onClick={() => setNotice("")}>
            {notice}
          </div>
        )}

        <div className="two-col">
          <div className="card panel">
            <h2>Your Job Openings</h2>
            {loading ? (
              <p className="muted">Loading your jobs…</p>
            ) : jobs.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">💼</div>
                <p>No jobs posted yet.</p>
                <span className="muted">Post your first job to start receiving applications.</span>
              </div>
            ) : (
              jobs.map((job) => (
                <div
                  key={job.id}
                  className={`job-row ${selected?.id === job.id ? "active" : ""}`}
                >
                  <div className="job-info">
                    <h3>{job.title}</h3>
                    <p className="muted">
                      {job.company} · {job.location} · {job.salary}
                    </p>
                    <p className="muted">
                      Deadline {formatDate(job.deadline)}
                      {job.is_expired && <span className="chip chip-red">Closed</span>}
                    </p>
                  </div>
                  <div className="job-actions">
                    <button className="btn-small" onClick={() => openApplicants(job)}>
                      Applicants <span className="count">{job.applicant_count}</span>
                    </button>
                    <button className="btn-small danger" onClick={() => deleteJob(job)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="card panel">
            <h2>{selected ? `Applicants: ${selected.title}` : "Applicants"}</h2>

            {!selected && (
              <div className="empty">
                <div className="empty-icon">📬</div>
                <p>Select a job to see its applicants.</p>
                <span className="muted">Best skill matches are shown first.</span>
              </div>
            )}

            {selected && loadingApplicants && <p className="muted">Loading applicants…</p>}

            {selected && !loadingApplicants && applicants.length === 0 && (
              <div className="empty">
                <div className="empty-icon">📭</div>
                <p>No applications yet.</p>
              </div>
            )}

            {applicants.map((a) => (
              <div key={a.application_id} className="applicant">
                <div className="applicant-top">
                  <div>
                    <h3>{a.username}</h3>
                    <p className="muted">
                      {a.course ? `${a.course}, ${a.college}` : "Profile not filled"}
                      {a.graduation_year ? ` · ${a.graduation_year}` : ""}
                    </p>
                  </div>
                  <select
                    className={`status-select s-${a.status}`}
                    value={a.status}
                    onChange={(e) => changeStatus(a, e.target.value)}
                    aria-label={`Status for ${a.username}`}
                  >
                    {STATUS_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="match">
                  <div className="match-bar">
                    <i style={{ width: `${a.match_percentage}%` }} />
                  </div>
                  <span>{Math.round(a.match_percentage)}% skill match</span>
                </div>

                <div className="chips">
                  {a.matched_skills.map((s) => (
                    <span key={s} className="chip chip-green">{s}</span>
                  ))}
                  {a.missing_skills.map((s) => (
                    <span key={s} className="chip chip-grey">{s}</span>
                  ))}
                </div>

                {a.integrity && (
                  <details className={`integrity i-${a.integrity.status}`}>
                    <summary>
                      Interview: {INTEGRITY_LABEL[a.integrity.status]} · {a.integrity.strikes} warning
                      {a.integrity.strikes === 1 ? "" : "s"}
                    </summary>
                    {a.integrity.termination_reason && (
                      <p className="muted">{a.integrity.termination_reason}</p>
                    )}
                    {a.integrity.events.length === 0 ? (
                      <p className="muted">No suspicious activity was recorded.</p>
                    ) : (
                      <ul>
                        {a.integrity.events.map((e, i) => (
                          <li key={i} className={e.counted ? "strike" : ""}>
                            <time>{formatTime(e.at)}</time> {EVENT_LABEL[e.type] || e.type}
                            {e.counted && <span className="chip chip-red">warning</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="muted">
                      This report only shows browser activity. Treat it as a signal and review it
                      yourself before deciding.
                    </p>
                  </details>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@500;700;800&family=DM+Sans:wght@400;500;700&display=swap');

.rd-root{
  --bg:#070c18; --panel:rgba(21,31,50,.72); --line:#263247;
  --gold:#d4a84f; --gold-soft:#f0cf86; --text:#f4f6fb; --muted:#9ca3af;
  position:relative; min-height:100vh; overflow:hidden;
  background:radial-gradient(1200px 600px at 80% -10%, #16233f 0%, var(--bg) 60%);
  color:var(--text); font-family:'DM Sans',Arial,sans-serif;
}
.rd-root h1,.rd-root h2,.rd-root h3{font-family:'Sora','DM Sans',sans-serif;margin:0}

/* background */
.orb{position:absolute;border-radius:50%;filter:blur(70px);opacity:.35;pointer-events:none;animation:drift 14s ease-in-out infinite alternate}
.orb-a{width:340px;height:340px;background:#d4a84f;top:-80px;left:-60px}
.orb-b{width:420px;height:420px;background:#2b4a9a;bottom:-120px;right:-80px;animation-delay:-6s}
.grid-floor{position:absolute;left:-20%;right:-20%;bottom:-10%;height:55%;pointer-events:none;
  background-image:linear-gradient(rgba(212,168,79,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(212,168,79,.12) 1px,transparent 1px);
  background-size:48px 48px;transform:perspective(500px) rotateX(62deg);
  mask-image:linear-gradient(to top,#000 10%,transparent 85%);-webkit-mask-image:linear-gradient(to top,#000 10%,transparent 85%)}
@keyframes drift{to{transform:translate(40px,30px) scale(1.12)}}

/* header */
.rd-header{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;
  padding:18px 6%;border-bottom:1px solid var(--line);backdrop-filter:blur(10px);background:rgba(7,12,24,.55)}
.brand{display:flex;align-items:center;gap:12px}
.brand h2{font-size:20px}
.brand-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;font-family:'Sora';font-weight:800;color:#111827;
  background:linear-gradient(135deg,var(--gold-soft),var(--gold));box-shadow:0 6px 18px rgba(212,168,79,.4)}

.rd-main{position:relative;z-index:1;padding:40px 6% 60px;max-width:1280px;margin:0 auto}

/* buttons */
.btn-primary{background:linear-gradient(135deg,var(--gold-soft),var(--gold));color:#111827;border:none;border-radius:10px;
  padding:13px 22px;font-weight:700;font-size:15px;cursor:pointer;font-family:inherit;
  box-shadow:0 6px 0 #9a7a2e,0 14px 24px rgba(212,168,79,.28);transition:transform .12s,box-shadow .12s}
.btn-primary:hover{transform:translateY(-2px);box-shadow:0 8px 0 #9a7a2e,0 18px 30px rgba(212,168,79,.38)}
.btn-primary:active{transform:translateY(5px);box-shadow:0 1px 0 #9a7a2e,0 4px 10px rgba(212,168,79,.25)}
.btn-ghost{background:transparent;color:var(--text);border:1px solid #64748b;border-radius:10px;padding:10px 18px;
  cursor:pointer;font-family:inherit;transition:background .2s,border-color .2s}
.btn-ghost:hover{background:rgba(255,255,255,.07);border-color:var(--gold)}
.btn-primary:focus-visible,.btn-ghost:focus-visible{outline:2px solid var(--gold-soft);outline-offset:3px}

/* hero */
.hero{display:grid;grid-template-columns:1.2fr 1fr;align-items:center;gap:20px;margin-bottom:34px}
.hero h1{font-size:clamp(34px,5vw,56px);line-height:1.05;font-weight:800;
  background:linear-gradient(180deg,#fff,#c9d3ea);-webkit-background-clip:text;background-clip:text;color:transparent}
.subtitle{color:var(--muted);font-size:18px;margin:14px 0 28px;max-width:42ch}

/* 3D cube */
.scene{height:300px;display:grid;place-items:center;perspective:900px;position:relative}
.cube{--s:130px;position:relative;width:var(--s);height:var(--s);transform-style:preserve-3d;animation:spin 16s linear infinite}
.scene:hover .cube{animation-duration:5s}
.face{position:absolute;inset:0;display:grid;place-items:center;font-family:'Sora';font-weight:800;font-size:22px;color:var(--gold-soft);
  background:linear-gradient(145deg,rgba(212,168,79,.22),rgba(43,74,154,.25));
  border:1.5px solid rgba(240,207,134,.8);box-shadow:inset 0 0 30px rgba(212,168,79,.25),0 0 22px rgba(212,168,79,.2);backdrop-filter:blur(2px)}
.f-front{transform:translateZ(65px)}
.f-back{transform:rotateY(180deg) translateZ(65px)}
.f-right{transform:rotateY(90deg) translateZ(65px)}
.f-left{transform:rotateY(-90deg) translateZ(65px)}
.f-top{transform:rotateX(90deg) translateZ(65px)}
.f-bottom{transform:rotateX(-90deg) translateZ(65px)}
.shadow{position:absolute;bottom:14px;width:150px;height:26px;border-radius:50%;background:radial-gradient(rgba(212,168,79,.35),transparent 70%);animation:pulse 4s ease-in-out infinite}
@keyframes spin{from{transform:rotateX(-22deg) rotateY(0)}to{transform:rotateX(-22deg) rotateY(360deg)}}
@keyframes pulse{50%{transform:scale(1.25);opacity:.6}}

/* cards + tilt */
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:22px;margin-bottom:22px}
.two-col{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:22px;margin-top:22px}
.tilt{--rx:0deg;--ry:0deg;--mx:50%;--my:50%;position:relative;transform-style:preserve-3d;
  transform:perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));transition:transform .18s ease-out}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:26px;
  backdrop-filter:blur(14px);box-shadow:0 20px 40px rgba(0,0,0,.35)}
.card::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .25s;
  background:radial-gradient(circle at var(--mx) var(--my),rgba(240,207,134,.2),transparent 55%)}
.card:hover{border-color:rgba(212,168,79,.6)}
.card:hover::after{opacity:1}
.lift{transform:translateZ(34px)}

.stat-icon{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:12px;font-size:20px;margin-bottom:14px;
  background:rgba(212,168,79,.14);border:1px solid rgba(212,168,79,.35)}
.stat h3{font-size:15px;font-weight:500;color:var(--muted)}
.stat-value{font-size:42px;margin-top:6px;font-weight:800}

.wide-row{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap}
.muted{color:var(--muted);font-size:15px}
.wide h2,.card h2{font-size:22px;margin-bottom:6px}

.empty{margin-top:18px;padding:26px 16px;text-align:center;border:1.5px dashed #34435d;border-radius:12px}
.empty-icon{font-size:30px;margin-bottom:8px;display:inline-block;animation:bob 3s ease-in-out infinite}
.empty p{margin:0 0 4px;font-weight:700}
@keyframes bob{50%{transform:translateY(-6px)}}

@media (max-width:860px){
  .hero{grid-template-columns:1fr}
  .scene{height:240px;order:-1}
  .cube{--s:100px}
  .f-front{transform:translateZ(50px)}.f-back{transform:rotateY(180deg) translateZ(50px)}
  .f-right{transform:rotateY(90deg) translateZ(50px)}.f-left{transform:rotateY(-90deg) translateZ(50px)}
  .f-top{transform:rotateX(90deg) translateZ(50px)}.f-bottom{transform:rotateX(-90deg) translateZ(50px)}
}
@media (prefers-reduced-motion:reduce){
  .cube,.orb,.shadow,.empty-icon{animation:none}
  .tilt{transition:none}
}
/* ---- recruiter workflow ---- */
.rd-alert{margin-bottom:20px;padding:14px 18px;border-radius:12px;background:rgba(232,96,76,.12);border:1px solid rgba(232,96,76,.4);color:#ffb4a8}
.rd-notice{margin-bottom:18px;padding:12px 16px;border-radius:12px;background:rgba(212,168,79,.12);border:1px solid rgba(212,168,79,.4);color:var(--gold-soft);cursor:pointer}
.panel{position:relative}
.job-row{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:16px 14px;margin-top:12px;border:1px solid var(--line);border-radius:12px;transition:border-color .2s,background .2s}
.job-row.active{border-color:var(--gold);background:rgba(212,168,79,.07)}
.job-info h3{font-size:17px}
.job-info p{margin:4px 0 0;font-size:14px}
.job-actions{display:flex;gap:8px}
.btn-small{background:transparent;color:var(--text);border:1px solid #64748b;border-radius:8px;padding:8px 14px;cursor:pointer;font-family:inherit;font-size:14px;transition:background .2s,border-color .2s}
.btn-small:hover{background:rgba(255,255,255,.07);border-color:var(--gold)}
.btn-small.danger:hover{border-color:#e8604c;color:#ff9b8c}
.btn-small:focus-visible,.status-select:focus-visible{outline:2px solid var(--gold-soft);outline-offset:2px}
.count{display:inline-block;min-width:22px;padding:1px 7px;margin-left:6px;border-radius:99px;background:var(--gold);color:#111827;font-weight:700;font-size:12px;text-align:center}
.chip{display:inline-block;padding:3px 10px;margin:4px 6px 0 0;border-radius:99px;font-size:12px;border:1px solid transparent}
.chip-green{background:rgba(74,222,128,.12);border-color:rgba(74,222,128,.35);color:#4ade80}
.chip-grey{background:rgba(255,255,255,.04);border-color:#34435d;color:var(--muted);text-decoration:line-through}
.chip-red{background:rgba(232,96,76,.14);border-color:rgba(232,96,76,.4);color:#ff9b8c;margin-left:8px}
.applicant{margin-top:14px;padding:16px;border:1px solid var(--line);border-radius:12px}
.applicant-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.applicant h3{font-size:17px}
.applicant p{margin:4px 0 0;font-size:14px}
.status-select{background:#121b2e;color:var(--text);border:1px solid #64748b;border-radius:8px;padding:8px 10px;font-family:inherit;font-size:14px;cursor:pointer}
.s-shortlisted{border-color:#d4a84f;color:var(--gold-soft)}
.s-offered{border-color:#4ade80;color:#4ade80}
.s-rejected{border-color:#e8604c;color:#ff9b8c}
.match{display:flex;align-items:center;gap:12px;margin-top:12px;font-size:13px;color:var(--muted)}
.match-bar{flex:1;height:6px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}
.match-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--gold),#4ade80)}
.chips{margin-top:8px}
.integrity{margin-top:12px;padding:10px 14px;border-radius:10px;border:1px solid var(--line);font-size:14px}
.integrity summary{cursor:pointer;font-weight:600}
.integrity ul{margin:10px 0 0;padding:0;list-style:none}
.integrity li{padding:5px 0;border-bottom:1px dashed #263247;color:var(--muted)}
.integrity li.strike{color:var(--text)}
.integrity time{display:inline-block;min-width:76px;color:var(--gold-soft);font-variant-numeric:tabular-nums}
.i-terminated{border-color:rgba(232,96,76,.6)}
.i-terminated summary{color:#ff9b8c}
.i-completed summary{color:#4ade80}
`;

export default RecruiterDashboard;