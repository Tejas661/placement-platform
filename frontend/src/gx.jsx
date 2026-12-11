import { Link } from "react-router-dom";



export const Crumbs = ({ page }) => (
  <nav className="gx-crumbs" aria-label="Breadcrumb">
    <Link to="/dashboard">Dashboard</Link><span>/</span>{page}
  </nav>
);

export function ScoreRing({ value, label, size = 120, color = "#1F6F5C" }) {
  const R = 46;
  const C = 2 * Math.PI * R;
  const v = value === null || value === undefined ? null : Math.max(0, Math.min(100, value));
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }} role="img"
      aria-label={`${label} ${v ?? "not available"}`}>
      <svg viewBox="0 0 110 110" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <circle cx="55" cy="55" r={R} fill="none" stroke="#E6E2D9" strokeWidth="9" />
        {v !== null && (
          <circle cx="55" cy="55" r={R} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C - (C * v) / 100} transform="rotate(-90 55 55)"
            style={{ transition: "stroke-dashoffset .8s" }} />
        )}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div>
          <b style={{ font: "700 28px Sora,sans-serif" }}>{v ?? "–"}</b>
          <div style={{ fontSize: 11, color: "#6B7280" }}>{label}</div>
        </div>
      </div>
    </div>
  );
}
