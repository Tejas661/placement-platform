import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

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

function RecruiterDashboard() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/api/jobs/")
      .then((response) => response.json())
      .then((data) => {
        setJobs(data);
      })
      .catch((error) => {
        console.log("Error fetching jobs:", error);
      });
  }, []);

  // Backend se data aaye to inhe API se set kar dena
  const stats = [
    { label: "Total Jobs", value: jobs.length, icon: "💼" },
    { label: "Total Applications", value: 0, icon: "📄" },
    { label: "Shortlisted", value: 0, icon: "⭐" },
  ];

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh");
    navigate("/");
  };

  return (
    <div className="rd-root">
      <style>{css}</style>

      {/* floating background orbs */}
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
        {/* ---------- hero ---------- */}
        <section className="hero">
          <div className="hero-text">
            <h1>Recruiter Dashboard</h1>
            <p className="subtitle">
              Manage jobs and find the right candidates.
            </p>
            <button
              className="btn-primary"
              onClick={() => navigate("/recruiter/post-job")}
            >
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

        {/* ---------- stats ---------- */}
        <div className="cards">
          {stats.map((s) => (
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

        {/* ---------- job management ---------- */}
        <TiltCard className="card wide" max={4}>
          <div className="lift wide-row">
            <div>
              <h2>Job Management</h2>
              <p className="muted">
                Create and manage job openings for students.
              </p>
            </div>
            <button
              className="btn-primary"
              onClick={() => navigate("/recruiter/post-job")}
            >
              + Post a Job
            </button>
          </div>
        </TiltCard>

        {/* ---------- lists ---------- */}
        <div className="two-col">
          <TiltCard className="card" max={6}>
  <div className="lift">
    <h2>Recent Job Openings</h2>

    {jobs.length === 0 ? (
      <p>No jobs posted yet.</p>
    ) : (
      jobs.map((job) => (
        <div key={job.id} style={{ marginTop: "20px" }}>
          <h3>{job.title}</h3>
          <p>{job.company}</p>
          <p>{job.location}</p>
          <p>{job.salary}</p>
        </div>
      ))
    )}
  </div>
</TiltCard>

          <TiltCard className="card" max={6}>
            <div className="lift">
              <h2>Applications</h2>
              <div className="empty">
                <div className="empty-icon">📬</div>
                <p>No applications yet.</p>
                <span className="muted">
                  Applications received from students will appear here.
                </span>
              </div>
            </div>
          </TiltCard>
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
`;

export default RecruiterDashboard;