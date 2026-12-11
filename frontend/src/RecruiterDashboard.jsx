import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard, BriefcaseBusiness, Users, UserCheck, CalendarDays,
  ChartNoAxesColumn, Settings, LogOut, Plus, Search, Bell, MapPin,
  IndianRupee, Clock3, MoreHorizontal, Download, ChevronRight,
  Sparkles, X, Building2, CheckCircle2, AlertCircle, Menu
} from "lucide-react";
import { api, clearSession } from "./api";
import ShortlistModal from "./ShortlistModal";
import InsightsModal from "./InsightsModal";

const STATUS_OPTIONS = [
  ["applied", "Applied"], ["shortlisted", "Shortlisted"],
  ["rejected", "Rejected"], ["offered", "Offer"],
];
const EVENT_LABEL = {
  left_window: "Left interview window or tab", fullscreen_exit: "Exited full-screen mode",
  paste: "Tried to paste text", no_face: "Face not visible to camera",
  multiple_faces: "More than one person detected", camera_off: "Camera turned off",
  copy: "Copied text", context_menu: "Opened right-click menu", offline: "Lost internet connection",
  monitor_off: "AI face check was not running",
};
const INTEGRITY_LABEL = { active: "In progress", completed: "Completed", terminated: "Terminated", abandoned: "Not finished" };
const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const formatTime = (value) => value ? new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—";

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
  const [jobSearch, setJobSearch] = useState("");
  const [applicantSearch, setApplicantSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [aiWindow, setAiWindow] = useState(null); // { type: "shortlist" | "insights", job }
  const [saving, setSaving] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [matchingCandidates, setMatchingCandidates] = useState([]);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchingError, setMatchingError] = useState("");
  const [companySettings, setCompanySettings] = useState(() => {
    try { return JSON.parse(localStorage.getItem("recruiter_company_settings")) || { company: "", contact: "", website: "", location: "" }; }
    catch { return { company: "", contact: "", website: "", location: "" }; }
  });

  const loadAll = useCallback(async () => {
    try {
      const [jobsData, statsData] = await Promise.all([api.get("/jobs/mine/"), api.get("/jobs/stats/")]);
      setJobs(Array.isArray(jobsData) ? jobsData : []);
      setStats(statsData || {});
      setError("");
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadAll(); }, [loadAll]);

  const openApplicants = async (job) => {
    setSelected(job); setApplicants([]); setApplicantSearch(""); setStatusFilter("all");
    setLoadingApplicants(true); setNotice("");
    try { setApplicants(await api.get(`/jobs/applicants/${job.id}/`)); }
    catch (err) { setNotice(err.message); }
    finally { setLoadingApplicants(false); }
  };

  const changeStatus = async (application, status) => {
    try {
      await api.patch(`/jobs/applications/${application.application_id}/status/`, { status });
      setApplicants((list) => list.map((a) => a.application_id === application.application_id ? { ...a, status } : a));
      setNotice(`${application.username} marked as ${status}.`); loadAll();
    } catch (err) { setNotice(err.message); throw err; }
  };

  const deleteJob = async (job) => {
    if (!window.confirm(`Delete "${job.title}"? Its applications will be deleted too.`)) return;
    try {
      await api.del(`/jobs/delete/${job.id}/`);
      if (selected?.id === job.id) { setSelected(null); setApplicants([]); }
      setNotice("Job deleted successfully."); loadAll();
    } catch (err) { setNotice(err.message); }
  };

  const saveJob = async (e) => {
    e.preventDefault(); if (!editing) return;
    setSaving(true);
    try {
      await api.put(`/jobs/update/${editing.id}/`, {
        title: editing.title, company: editing.company, location: editing.location,
        salary: editing.salary, deadline: editing.deadline,
        required_skills: editing.required_skills, description: editing.description,
        job_type: editing.job_type, work_mode: editing.work_mode,
      });
      setEditing(null); setNotice("Job details updated."); loadAll();
    } catch (err) { setNotice(err.message); }
    finally { setSaving(false); }
  };

  const loadMatching = async () => {
    if (!jobs.length) { setMatchingCandidates([]); return; }
    setMatchingLoading(true); setMatchingError("");
    try {
      const lists = await Promise.all(jobs.map((job) => api.get(`/jobs/applicants/${job.id}/`).catch(() => [])));
      const combined = lists.flatMap((list, index) => (Array.isArray(list) ? list : []).map((candidate) => ({ ...candidate, job_title: jobs[index].title })));
      const unique = [...new Map(combined.map((candidate) => [candidate.application_id, candidate])).values()];
      unique.sort((a, b) => Number(b.match_percentage || 0) - Number(a.match_percentage || 0));
      setMatchingCandidates(unique);
    } catch (err) { setMatchingError(err.message || "Could not load candidate matches."); }
    finally { setMatchingLoading(false); }
  };

  const saveCompanySettings = (e) => {
    e.preventDefault();
    localStorage.setItem("recruiter_company_settings", JSON.stringify(companySettings));
    setNotice("Company settings saved on this browser.");
  };

  const logout = () => { clearSession(); navigate("/"); };
  const total = Number(stats?.total_applicants || 0);
  const shortlisted = Number(stats?.shortlisted || 0);
  const offers = Number(stats?.offers || 0);
  const filteredJobs = useMemo(() => jobs.filter((j) => `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(jobSearch.toLowerCase())), [jobs, jobSearch]);
  const filteredApplicants = useMemo(() => applicants.filter((a) => {
    const matchesText = `${a.username} ${a.course || ""} ${a.college || ""}`.toLowerCase().includes(applicantSearch.toLowerCase());
    return matchesText && (statusFilter === "all" || a.status === statusFilter);
  }), [applicants, applicantSearch, statusFilter]);
  const maxApplicants = Math.max(1, ...jobs.map((j) => Number(j.applicant_count || 0)));
  const funnel = [
    { label: "Applications", value: total, width: 100 },
    { label: "Shortlisted", value: shortlisted, width: total ? shortlisted / total * 100 : 0 },
    { label: "Offers", value: offers, width: total ? offers / total * 100 : 0 },
  ];

  const navItems = [
    ["Overview", LayoutDashboard, "overview"], ["Job openings", BriefcaseBusiness, "jobs"],
    ["Applicants", Users, "applicants"], ["AI matching", Sparkles, "matching"],
    ["Analytics", ChartNoAxesColumn, "analytics"],
  ];

  return (
    <div className="recruiter-shell">
      <style>{styles}</style>
      <aside className={`recruiter-sidebar ${mobileNav ? "show" : ""}`}>
        <div className="sidebar-brand"><span className="brand-symbol">P</span><span>Placement<span className="brand-ai">AI</span></span></div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav>{navItems.map(([label, Icon, id]) => <a key={id} href={`#${id}`} onClick={() => setMobileNav(false)} className={id === "overview" ? "nav-link active" : "nav-link"}><Icon size={18}/><span>{label}</span></a>)}</nav>
        <div className="sidebar-bottom">
          <div className="sidebar-label">ACCOUNT</div>
          <a className="nav-link" href="#settings" onClick={() => setMobileNav(false)}><Settings size={18}/>Settings</a>
          <button className="nav-link logout-link" onClick={logout}><LogOut size={18}/>Logout</button>
          <div className="profile-mini"><div className="profile-avatar">R</div><div><b>Recruiter</b><small>Company account</small></div><MoreHorizontal size={18}/></div>
        </div>
      </aside>
      <main className="recruiter-main" id="overview">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle menu"><Menu/></button>
          <div className="breadcrumb">Workspace <ChevronRight size={14}/> <b>Overview</b></div>
          <div className="topbar-right"><span className="today-label">Recruitment workspace</span><button className="icon-button" onClick={() => setNotice("You are all caught up.")} aria-label="Notifications"><Bell size={18}/></button><div className="top-avatar">R</div></div>
        </header>

        <section className="welcome-row">
          <div><div className="eyebrow">RECRUITER WORKSPACE</div><h1>Good to see you<span>.</span></h1><p>Here's what's happening with your hiring pipeline.</p></div>
          <button className="primary-action" onClick={() => navigate("/recruiter/post-job")}><Plus size={18}/> Post a job</button>
        </section>

        {error && <div className="message error"><AlertCircle size={17}/>{error}</div>}
        {notice && <div className="message success" role="status"><CheckCircle2 size={17}/>{notice}<button onClick={() => setNotice("")}><X size={16}/></button></div>}

        <section className="metric-grid">
          <Metric icon={<BriefcaseBusiness/>} label="Active job openings" value={stats?.jobs_posted ?? jobs.length} note="Jobs posted by you"/>
          <Metric icon={<Users/>} label="Total applicants" value={total} note="Across all your jobs"/>
          <Metric icon={<UserCheck/>} label="Shortlisted" value={shortlisted} note={total ? `${Math.round(shortlisted / total * 100)}% of applicants` : "Candidates in review"}/>
          <Metric icon={<CheckCircle2/>} label="Offers made" value={offers} note="Successful selections"/>
        </section>

        <section className="overview-grid">
          <div className="surface pipeline-card" id="pipeline">
            <div className="section-heading"><div><h2>Hiring pipeline</h2><p>Candidate progress across all openings</p></div><span className="soft-tag">LIVE OVERVIEW</span></div>
            <div className="pipeline-content">{funnel.map((item, index) => <div className="funnel-row" key={item.label}><div className="funnel-meta"><span>{item.label}</span><b>{item.value}</b></div><div className="funnel-track"><div className={`funnel-fill fill-${index}`} style={{ width: `${Math.max(item.width, item.value ? 4 : 0)}%` }}/></div></div>)}</div>
            <div className="pipeline-foot"><span>Applicants received</span><b>{total} candidates</b></div>
          </div>
          <div className="surface quick-card">
            <div className="section-heading"><div><h2>Quick actions</h2><p>Move your hiring forward</p></div><Sparkles size={19} className="accent-icon"/></div>
            <button className="quick-action" onClick={() => navigate("/recruiter/post-job")}><span className="quick-icon"><Plus/></span><span><b>Create a new job</b><small>Publish a role and invite applicants</small></span><ChevronRight/></button>
            <button className="quick-action" onClick={() => document.getElementById("jobs")?.scrollIntoView({ behavior: "smooth" })}><span className="quick-icon"><BriefcaseBusiness/></span><span><b>Manage job openings</b><small>Review your active positions</small></span><ChevronRight/></button>
            <button className="quick-action" onClick={() => document.getElementById("applicants")?.scrollIntoView({ behavior: "smooth" })}><span className="quick-icon"><Users/></span><span><b>Review applicants</b><small>Check candidate skill matches</small></span><ChevronRight/></button>
          </div>
        </section>

        <section className="surface jobs-surface" id="jobs">
          <div className="section-heading jobs-heading"><div><h2>Job openings</h2><p>Manage the roles you're currently hiring for</p></div><button className="outline-action" onClick={() => navigate("/recruiter/post-job")}><Plus size={16}/> Add job</button></div>
          <div className="toolbar"><div className="search-box"><Search size={17}/><input value={jobSearch} onChange={(e) => setJobSearch(e.target.value)} placeholder="Search by role, company or location"/></div><span className="result-count">{filteredJobs.length} openings</span></div>
          {loading ? <div className="empty-state">Loading your job openings...</div> : filteredJobs.length === 0 ? <div className="empty-state"><BriefcaseBusiness size={30}/><b>{jobs.length ? "No matching jobs" : "No jobs posted yet"}</b><span>{jobs.length ? "Try another search." : "Create your first job opening to start receiving applications."}</span></div> : <div className="job-list">{filteredJobs.map((job) => <article className={`job-card ${selected?.id === job.id ? "job-selected" : ""}`} key={job.id}>
            <div className="company-mark"><Building2 size={21}/></div><div className="job-details"><h3>{job.title}</h3><div className="job-meta"><span><Building2 size={14}/>{job.company || "Company"}</span><span><MapPin size={14}/>{job.location || "Location not set"}</span>{job.salary && <span><IndianRupee size={14}/>{job.salary}</span>}</div><div className="job-deadline"><Clock3 size={13}/> Deadline: {formatDate(job.deadline)} {job.is_expired && <em>Closed</em>}</div></div>
            <div className="job-applicant-count"><b>{job.applicant_count ?? 0}</b><small>Applicants</small></div>
            <div className="job-buttons"><button onClick={() => openApplicants(job)}>View applicants <ChevronRight size={15}/></button><button className="ai-job-btn" title="Rank applicants fairly with AI" onClick={() => setAiWindow({ type: "shortlist", job })}><Sparkles size={14}/> AI shortlist</button><button className="ai-job-btn" title="Hiring insights" onClick={() => setAiWindow({ type: "insights", job })}><ChartNoAxesColumn size={14}/> Insights</button><button className="more-button" title="Edit job" onClick={() => setEditing({ ...job })}><MoreHorizontal size={18}/></button><button className="delete-button" title="Delete job" onClick={() => deleteJob(job)}><X size={16}/></button></div>
          </article>)}</div>}
        </section>

        <section className="surface applicants-surface" id="applicants">
          <div className="section-heading"><div><h2>{selected ? `Applicants · ${selected.title}` : "Applicant review"}</h2><p>{selected ? "Review candidate profiles and update their application status" : "Choose a job opening above to view its applicants"}</p></div>{selected && <div className="ai-actions"><button className="ai-job-btn" onClick={() => setAiWindow({ type: "shortlist", job: selected })}><Sparkles size={14}/> AI shortlist</button><button className="ai-job-btn" onClick={() => setAiWindow({ type: "insights", job: selected })}><ChartNoAxesColumn size={14}/> Insights</button><button className="text-action" onClick={() => { setSelected(null); setApplicants([]); }}>Clear selection</button></div>}</div>
          {selected && <div className="applicant-toolbar"><div className="search-box"><Search size={16}/><input value={applicantSearch} onChange={(e) => setApplicantSearch(e.target.value)} placeholder="Search candidates"/></div><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option>{STATUS_OPTIONS.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select><button className="outline-action export-button" onClick={() => { const rows = [["Name","Course","College","Match %","Status"], ...filteredApplicants.map(a => [a.username,a.course || "",a.college || "",a.match_percentage,a.status])]; const csv = rows.map(r => r.map(v => `"${String(v ?? "").replaceAll('"','""')}"`).join(",")).join("\n"); const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" })); const link = document.createElement("a"); link.href = url; link.download = "applicants.csv"; link.click(); URL.revokeObjectURL(url); }}><Download size={15}/> Export</button></div>}
          {!selected ? <div className="empty-state"><Users size={30}/><b>No job selected</b><span>Select “View applicants” on a job to see candidates and their skill matches.</span></div> : loadingApplicants ? <div className="empty-state">Loading applicants...</div> : filteredApplicants.length === 0 ? <div className="empty-state"><Users size={28}/><b>No applicants found</b><span>Try changing the search or status filter.</span></div> : <div className="applicant-table-wrap"><table className="applicant-table"><thead><tr><th>Candidate</th><th>Skill match</th><th>Matched skills</th><th>Applied status</th></tr></thead><tbody>{filteredApplicants.map((a) => <><tr key={a.application_id}><td><div className="candidate-cell"><div className="candidate-avatar">{(a.username || "C").charAt(0).toUpperCase()}</div><div><b>{a.username}</b><small>{a.course ? `${a.course}${a.college ? ` · ${a.college}` : ""}` : "Profile not filled"}{a.graduation_year ? ` · ${a.graduation_year}` : ""}</small></div></div></td><td><div className="match-cell"><b>{Math.round(a.match_percentage || 0)}%</b><div className="match-track"><i style={{ width: `${Math.min(100, Math.max(0, a.match_percentage || 0))}%` }}/></div></div></td><td><div className="skill-chips">{(a.matched_skills || []).slice(0, 4).map(s => <span key={s}>{s}</span>)}{!(a.matched_skills || []).length && <small>No matching skills</small>}</div></td><td><select className={`status-pill status-${a.status}`} value={a.status} onChange={(e) => changeStatus(a, e.target.value)} aria-label={`Status for ${a.username}`}>{STATUS_OPTIONS.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></td></tr><tr className="detail-row"><td colSpan="4"><details><summary>Interview integrity report {a.integrity ? `· ${INTEGRITY_LABEL[a.integrity.status] || a.integrity.status} · ${a.integrity.strikes} warnings` : "· No report"}</summary>{a.integrity && <div className="integrity-content">{a.integrity.termination_reason && <p>{a.integrity.termination_reason}</p>}{(a.integrity.events || []).length ? <ul>{a.integrity.events.map((ev,i) => <li key={i}>{formatTime(ev.at)} · {EVENT_LABEL[ev.type] || ev.type}{ev.counted ? " · Warning" : ""}</li>)}</ul> : <p>No suspicious activity was recorded.</p>}<small>This report shows browser activity only. Review it yourself before making a decision.</small></div>}</details></td></tr></>)}</tbody></table></div>}
        </section>
        <section className="surface extra-section" id="matching">
          <div className="section-heading"><div><h2>AI candidate matching</h2><p>Rank applicants using the skill-match scores returned by your existing placement platform.</p></div><button className="outline-action" onClick={loadMatching} disabled={matchingLoading}><Sparkles size={15}/>{matchingLoading ? "Analyzing..." : "Find matches"}</button></div>
          {matchingError && <div className="message error">{matchingError}</div>}
          {matchingLoading ? <div className="empty-state">Checking applicants across your job openings...</div> : matchingCandidates.length === 0 ? <div className="empty-state"><Sparkles size={28}/><b>No candidate matches loaded</b><span>Click “Find matches” to rank applicants from your current job openings.</span></div> : <div className="match-list">{matchingCandidates.slice(0, 10).map((candidate) => <div className="match-item" key={candidate.application_id}><div className="candidate-avatar">{(candidate.username || "C").charAt(0).toUpperCase()}</div><div className="match-person"><b>{candidate.username || "Candidate"}</b><small>{candidate.job_title} · {candidate.course || "Course not added"}</small><div className="skill-chips">{(candidate.matched_skills || []).slice(0, 5).map((skill) => <span key={skill}>{skill}</span>)}</div></div><strong>{Math.round(candidate.match_percentage || 0)}% match</strong></div>)}</div>}
          <p className="section-note">Match ranking is based on the existing skill-match percentage. It is a decision-support signal, not an automated hiring decision.</p>
        </section>

        <section className="surface extra-section" id="analytics">
          <div className="section-heading"><div><h2>Hiring analytics</h2><p>Summary based on your current job and application data.</p></div></div>
          <div className="analytics-grid"><div><b>{jobs.length}</b><span>Job openings</span></div><div><b>{total}</b><span>Applications</span></div><div><b>{shortlisted}</b><span>Shortlisted</span></div><div><b>{offers}</b><span>Offers</span></div></div>
          <div className="analytics-bar"><span>Shortlist rate</span><div className="funnel-track"><div className="funnel-fill fill-1" style={{width:`${total ? Math.min(100, shortlisted / total * 100) : 0}%`}}/></div><b>{total ? Math.round(shortlisted / total * 100) : 0}%</b></div>
        </section>

        <section className="surface extra-section" id="settings">
          <div className="section-heading"><div><h2>Company settings</h2><p>Save the recruiter workspace details used on this browser.</p></div></div>
          <form className="settings-form" onSubmit={saveCompanySettings}>
            <label>Company name<input value={companySettings.company} onChange={(e) => setCompanySettings({...companySettings, company:e.target.value})} placeholder="Your company name"/></label>
            <label>Contact email<input type="email" value={companySettings.contact} onChange={(e) => setCompanySettings({...companySettings, contact:e.target.value})} placeholder="hr@company.com"/></label>
            <label>Website<input value={companySettings.website} onChange={(e) => setCompanySettings({...companySettings, website:e.target.value})} placeholder="https://company.com"/></label>
            <label>Office location<input value={companySettings.location} onChange={(e) => setCompanySettings({...companySettings, location:e.target.value})} placeholder="City, State"/></label>
            <button className="primary-action">Save settings</button>
          </form>
          <p className="section-note">These settings are currently stored in this browser only; they are not synced to the Django database.</p>
        </section>

        <footer className="dashboard-footer">PlacementAI <span>·</span> Recruiter workspace</footer>
      </main>

      {aiWindow?.type === "shortlist" && <ShortlistModal job={aiWindow.job} onClose={() => setAiWindow(null)} onStatus={changeStatus}/>}
      {aiWindow?.type === "insights" && <InsightsModal job={aiWindow.job} onClose={() => setAiWindow(null)}/>}

      {editing && <div className="modal-backdrop" onClick={() => setEditing(null)}><form className="edit-modal" onSubmit={saveJob} onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><h2>Edit job opening</h2><p>Update the details for this position.</p></div><button type="button" onClick={() => setEditing(null)}><X/></button></div>{[["title","Job title"],["company","Company"],["location","Location"],["salary","Salary"],["deadline","Application deadline"],["required_skills","Required skills (comma separated)"],["job_type","Job type"],["work_mode","Work mode"]].map(([key,label]) => <label key={key}>{label}<input type={key === "deadline" ? "date" : "text"} value={editing[key] || ""} onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}/></label>)}<label>Description<textarea rows="4" value={editing.description || ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })}/></label><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setEditing(null)}>Cancel</button><button className="primary-action" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></div></form></div>}
    </div>
  );
}

function Metric({ icon, label, value, note }) {
  return <article className="metric-card"><div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-dot"/></div><div className="metric-value">{value ?? 0}</div><div className="metric-label">{label}</div><div className="metric-note">{note}</div></article>;
}

const styles = `
.ai-job-btn{display:inline-flex;align-items:center;gap:6px;padding:9px 13px;border-radius:10px;border:1px solid #cfd9f7;background:#edf2ff;color:#3459d1;cursor:pointer;font:600 13px 'DM Sans',sans-serif}.ai-job-btn:hover{background:#dfe8ff}.ai-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.job-buttons{flex-wrap:wrap}
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap');
.recruiter-shell{--ink:#172235;--muted:#778397;--line:#e8edf3;--blue:#3459d1;--blue-light:#edf2ff;--bg:#f5f7fb;min-height:100vh;background:var(--bg);color:var(--ink);font-family:'DM Sans',sans-serif;display:flex}.recruiter-shell *{box-sizing:border-box}.recruiter-sidebar{width:248px;background:#fff;border-right:1px solid var(--line);padding:27px 17px 18px;display:flex;flex-direction:column;position:fixed;inset:0 auto 0 0;z-index:10}.sidebar-brand{display:flex;align-items:center;gap:11px;padding:0 10px 36px;font:800 19px Manrope,sans-serif;letter-spacing:-.6px}.brand-symbol{width:35px;height:35px;border-radius:10px;background:#3459d1;color:#fff;display:grid;place-items:center;font-size:19px}.brand-ai{color:#3459d1}.sidebar-label{font-size:10px;font-weight:700;letter-spacing:1.5px;color:#a0aabc;padding:0 12px 12px}.recruiter-sidebar nav{display:grid;gap:5px}.nav-link{height:44px;display:flex;align-items:center;gap:13px;padding:0 13px;border:0;border-radius:9px;background:transparent;color:#718096;text-decoration:none;font:600 13px 'DM Sans';cursor:pointer;text-align:left;width:100%}.nav-link:hover,.nav-link.active{background:#edf2ff;color:#3459d1}.sidebar-bottom{margin-top:auto}.sidebar-bottom .sidebar-label{padding-top:20px}.logout-link{margin-top:4px}.profile-mini{display:flex;align-items:center;gap:10px;border-top:1px solid var(--line);margin-top:20px;padding:17px 5px 0;color:#536176}.profile-avatar,.top-avatar{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#e8edff;color:#3459d1;font-weight:700}.profile-mini b,.profile-mini small{display:block}.profile-mini b{font-size:12px}.profile-mini small{font-size:10px;color:#9aa4b3;margin-top:3px}.profile-mini>svg{margin-left:auto}.recruiter-main{margin-left:248px;width:calc(100% - 248px);max-width:1600px;padding:0 42px 28px}.topbar{height:70px;border-bottom:1px solid #e9edf3;display:flex;align-items:center;justify-content:space-between}.breadcrumb{display:flex;align-items:center;gap:9px;color:#98a2b2;font-size:12px}.breadcrumb b{color:#354258}.topbar-right{display:flex;align-items:center;gap:18px}.today-label{font-size:12px;color:#8894a5}.icon-button{border:1px solid var(--line);background:#fff;border-radius:9px;width:36px;height:36px;display:grid;place-items:center;color:#65748a}.top-avatar{width:32px;height:32px}.mobile-menu{display:none}.welcome-row{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:32px 0 25px}.eyebrow{font-size:10px;font-weight:700;letter-spacing:1.5px;color:#6e85d7;margin-bottom:8px}.welcome-row h1{font:800 clamp(25px,3vw,32px) Manrope,sans-serif;letter-spacing:-1.1px;margin:0}.welcome-row h1 span{color:#3459d1}.welcome-row p{font-size:13px;color:#8994a5;margin:7px 0 0}.primary-action{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;background:#3459d1;color:#fff;border-radius:8px;padding:11px 16px;font:700 12px 'DM Sans';cursor:pointer;box-shadow:0 4px 10px #3459d126}.primary-action:hover{background:#2849b5}.primary-action:disabled{opacity:.6;cursor:wait}.message{display:flex;align-items:center;gap:9px;border-radius:8px;padding:11px 13px;margin-bottom:15px;font-size:12px}.message.error{background:#fff0ef;color:#b83e35}.message.success{background:#eaf8f0;color:#21764b}.message button{margin-left:auto;border:0;background:none;color:inherit;cursor:pointer}.metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}.metric-card,.surface{background:#fff;border:1px solid #e9edf3;border-radius:11px;box-shadow:0 2px 8px #1d2d4510}.metric-card{padding:17px 18px;min-height:143px}.metric-top{display:flex;justify-content:space-between;align-items:center}.metric-icon{width:34px;height:34px;border-radius:9px;background:#edf2ff;color:#3459d1;display:grid;place-items:center}.metric-icon svg{width:17px;height:17px}.metric-dot{width:6px;height:6px;background:#4ab887;border-radius:50%}.metric-value{font:800 27px Manrope,sans-serif;margin-top:12px;letter-spacing:-.8px}.metric-label{font-size:12px;font-weight:700;color:#4c596d;margin-top:1px}.metric-note{font-size:10px;color:#9aa4b3;margin-top:4px}.overview-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:15px;margin-top:17px}.surface{padding:20px 21px}.section-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:15px}.section-heading h2{font:800 15px Manrope,sans-serif;margin:0;letter-spacing:-.25px}.section-heading p{font-size:11px;color:#98a2b2;margin:5px 0 0}.soft-tag{font-size:9px;font-weight:700;letter-spacing:1px;color:#7185ce;background:#f0f3ff;padding:6px 8px;border-radius:5px}.pipeline-content{margin-top:22px;display:grid;gap:17px}.funnel-meta{display:flex;justify-content:space-between;font-size:11px;color:#718096;margin-bottom:7px}.funnel-meta b{color:#29364a}.funnel-track{height:8px;border-radius:10px;background:#f0f2f6;overflow:hidden}.funnel-fill{height:100%;border-radius:10px;background:#3459d1}.fill-1{background:#7890e6}.fill-2{background:#44ad83}.pipeline-foot{border-top:1px solid var(--line);margin-top:19px;padding-top:12px;display:flex;justify-content:space-between;color:#8b96a6;font-size:10px}.pipeline-foot b{color:#3c4a5e}.accent-icon{color:#657bd1}.quick-card{padding-bottom:10px}.quick-action{display:flex;align-items:center;gap:11px;width:100%;border:0;border-top:1px solid #f0f2f6;background:#fff;text-align:left;padding:12px 0;cursor:pointer;color:#8994a5}.quick-action:first-of-type{margin-top:12px}.quick-action:hover b{color:#3459d1}.quick-icon{width:32px;height:32px;display:grid;place-items:center;background:#f1f4ff;color:#526ed0;border-radius:8px}.quick-icon svg{width:16px}.quick-action span:nth-child(2){flex:1}.quick-action b,.quick-action small{display:block}.quick-action b{font-size:11px;color:#354258}.quick-action small{font-size:10px;color:#9aa4b3;margin-top:3px}.quick-action>svg{width:15px}.jobs-surface,.applicants-surface{margin-top:17px}.jobs-heading{align-items:center}.outline-action{display:inline-flex;align-items:center;gap:6px;background:#fff;color:#4058a6;border:1px solid #dce3f2;border-radius:7px;padding:8px 11px;font:700 10px 'DM Sans';cursor:pointer}.outline-action:hover{background:#f3f5ff}.toolbar{display:flex;align-items:center;justify-content:space-between;margin:17px 0 12px}.search-box{height:35px;max-width:370px;flex:1;display:flex;align-items:center;gap:8px;border:1px solid #e7ebf1;border-radius:7px;padding:0 10px;color:#9ba5b4}.search-box input{border:0;outline:0;width:100%;font:11px 'DM Sans';color:#344054;background:transparent}.search-box input::placeholder{color:#a5aebb}.result-count{font-size:10px;color:#98a2b2}.job-list{display:grid;gap:9px}.job-card{display:flex;align-items:center;gap:13px;padding:13px;border:1px solid #edf0f5;border-radius:8px;transition:border .2s,background .2s}.job-card:hover,.job-selected{border-color:#cbd6fa;background:#fbfcff}.company-mark{width:38px;height:38px;flex:0 0 38px;border-radius:9px;background:#f0f3ff;color:#536dc9;display:grid;place-items:center}.job-details{flex:1;min-width:140px}.job-details h3{font:700 12px Manrope,sans-serif;margin:0;color:#29364a}.job-meta{display:flex;flex-wrap:wrap;gap:11px;margin-top:6px}.job-meta span,.job-deadline{display:flex;align-items:center;gap:4px;color:#8c98a9;font-size:9px}.job-meta svg,.job-deadline svg{width:12px}.job-deadline{margin-top:6px}.job-deadline em{font-style:normal;color:#c45d53;background:#fff0ef;border-radius:4px;padding:2px 5px}.job-applicant-count{text-align:center;min-width:55px}.job-applicant-count b,.job-applicant-count small{display:block}.job-applicant-count b{font:800 17px Manrope;color:#344b9c}.job-applicant-count small{font-size:9px;color:#9aa4b3}.job-buttons{display:flex;align-items:center;gap:5px}.job-buttons button{display:flex;align-items:center;gap:4px;border:1px solid #e0e6f2;background:#fff;color:#435ba9;border-radius:6px;padding:7px 8px;font:700 9px 'DM Sans';cursor:pointer}.job-buttons .more-button,.job-buttons .delete-button{width:29px;height:29px;justify-content:center;padding:0;color:#78859a}.job-buttons .delete-button{color:#c46b68}.empty-state{min-height:125px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;color:#a2adbb;text-align:center;font-size:11px}.empty-state svg{color:#9eacd6}.empty-state b{color:#536176;font-size:12px}.applicants-surface .section-heading{align-items:center}.text-action{border:0;background:none;color:#5269bd;font:600 10px 'DM Sans';cursor:pointer}.applicant-toolbar{display:flex;gap:9px;margin:16px 0 12px}.applicant-toolbar select{border:1px solid #e7ebf1;border-radius:7px;padding:0 10px;background:#fff;color:#64748b;font:10px 'DM Sans'}.export-button{margin-left:auto}.applicant-table-wrap{overflow-x:auto}.applicant-table{width:100%;border-collapse:collapse;min-width:650px}.applicant-table th{text-align:left;font-size:9px;letter-spacing:.5px;color:#9aa4b3;font-weight:700;background:#fafbfd;padding:11px 9px}.applicant-table td{padding:11px 9px;border-top:1px solid #f0f2f6;font-size:10px;color:#536176}.candidate-cell{display:flex;align-items:center;gap:9px}.candidate-avatar{width:30px;height:30px;display:grid;place-items:center;background:#edf2ff;color:#4560bc;border-radius:50%;font-weight:700}.candidate-cell b,.candidate-cell small{display:block}.candidate-cell b{font-size:11px;color:#344054}.candidate-cell small{font-size:9px;color:#98a2b2;margin-top:3px}.match-cell{display:flex;align-items:center;gap:7px}.match-cell b{font-size:10px;color:#3c5ab8;min-width:28px}.match-track{width:65px;height:5px;border-radius:5px;background:#edf0f5;overflow:hidden}.match-track i{display:block;height:100%;background:#4db48a;border-radius:5px}.skill-chips{display:flex;gap:4px;flex-wrap:wrap}.skill-chips span{background:#edf8f2;color:#34815d;border-radius:4px;padding:3px 5px;font-size:8px}.skill-chips small{color:#9aa4b3}.status-pill{border:1px solid #dce4f3;border-radius:20px;padding:5px 8px;background:#f4f6ff;color:#5068bb;font:600 9px 'DM Sans';cursor:pointer}.status-shortlisted{background:#fff8e9;border-color:#f3dfaa;color:#a77b24}.status-offered{background:#eaf8f0;border-color:#c5e9d5;color:#32815b}.status-rejected{background:#fff0ef;border-color:#f2d0cd;color:#bd5a54}.detail-row td{padding:0 9px 8px;border-top:0}.detail-row details{font-size:9px;color:#8c97a7}.detail-row summary{cursor:pointer}.integrity-content{padding:8px 0 4px;color:#778397}.integrity-content ul{padding-left:16px}.integrity-content li{margin:5px 0}.integrity-content small{font-size:9px}.dashboard-footer{text-align:center;color:#a5afbd;font-size:10px;padding:25px 0 5px}.dashboard-footer span{padding:0 5px}.modal-backdrop{position:fixed;inset:0;background:#17223580;z-index:30;display:grid;place-items:center;padding:20px}.edit-modal{width:min(560px,100%);max-height:90vh;overflow:auto;background:#fff;border-radius:13px;padding:22px;display:grid;grid-template-columns:1fr 1fr;gap:12px;box-shadow:0 20px 70px #14213a35}.modal-heading{grid-column:1/-1;display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:5px}.modal-heading h2{font:800 17px Manrope;margin:0}.modal-heading p{font-size:11px;color:#8b96a6;margin:5px 0}.modal-heading button{border:0;background:none;color:#78859a;cursor:pointer}.edit-modal label{display:grid;gap:5px;font-size:10px;font-weight:700;color:#657187}.edit-modal input,.edit-modal textarea{width:100%;border:1px solid #e2e7ef;border-radius:6px;padding:9px;font:11px 'DM Sans';outline-color:#9aacec}.edit-modal label:has(textarea){grid-column:1/-1}.modal-actions{grid-column:1/-1;display:flex;justify-content:flex-end;gap:9px;margin-top:6px}.cancel-button{border:1px solid #e1e6ee;background:#fff;border-radius:7px;padding:9px 14px;color:#657187;font:600 11px 'DM Sans';cursor:pointer}
.recruiter-shell h1,.recruiter-shell h2,.recruiter-shell h3{color:#1d2939!important;opacity:1!important}.recruiter-shell .welcome-row h1 span{color:#3459d1!important}.extra-section{margin-top:17px;scroll-margin-top:20px}.match-list{display:grid;gap:8px;margin-top:16px}.match-item{display:flex;align-items:center;gap:11px;padding:12px;border:1px solid #edf0f5;border-radius:8px}.match-person{flex:1;min-width:0}.match-person b,.match-person small{display:block}.match-person b{font-size:12px;color:#263449}.match-person small{font-size:10px;color:#8994a5;margin:3px 0 7px}.match-item>strong{font-size:12px;color:#3459d1;white-space:nowrap}.section-note{font-size:10px;color:#8b96a6;margin:13px 0 0}.analytics-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:17px}.analytics-grid>div{padding:15px;background:#f7f8fc;border-radius:8px}.analytics-grid b,.analytics-grid span{display:block}.analytics-grid b{font:800 22px Manrope;color:#25344a}.analytics-grid span{font-size:10px;color:#8994a5;margin-top:3px}.analytics-bar{display:flex;align-items:center;gap:12px;margin-top:17px;font-size:11px;color:#68758a}.analytics-bar .funnel-track{flex:1}.analytics-bar b{color:#344b9c}.settings-form{display:grid;grid-template-columns:1fr 1fr;gap:13px;margin-top:17px}.settings-form label{display:grid;gap:6px;font-size:10px;font-weight:700;color:#657187}.settings-form input{height:37px;border:1px solid #e2e7ef;border-radius:7px;padding:0 10px;font:11px 'DM Sans';outline-color:#9aacec}.settings-form button{justify-self:start}.nav-link[href="#settings"]{box-sizing:border-box}.extra-section .outline-action:disabled{opacity:.6;cursor:wait}
@media(max-width:1100px){.recruiter-main{padding:0 25px 25px}.metric-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:760px){.recruiter-sidebar{transform:translateX(-100%);transition:transform .2s;box-shadow:8px 0 25px #17223518}.recruiter-sidebar.show{transform:translateX(0)}.recruiter-main{margin-left:0;width:100%;padding:0 16px 20px}.mobile-menu{display:grid;place-items:center;border:0;background:none;color:#536176}.topbar{gap:12px}.today-label{display:none}.welcome-row{align-items:flex-start;flex-direction:column}.overview-grid{grid-template-columns:1fr}.analytics-grid{grid-template-columns:repeat(2,1fr)}.settings-form{grid-template-columns:1fr}.metric-grid{gap:9px}.metric-card{padding:13px;min-height:130px}.job-card{flex-wrap:wrap}.job-details{min-width:calc(100% - 55px)}.job-applicant-count{margin-left:51px}.job-buttons{margin-left:auto}.applicant-toolbar{flex-wrap:wrap}.applicant-toolbar .search-box{min-width:100%}.export-button{margin-left:0}.edit-modal{grid-template-columns:1fr}.modal-heading,.edit-modal label:has(textarea),.modal-actions{grid-column:1}.topbar-right{gap:9px}}
`;

export default RecruiterDashboard;
