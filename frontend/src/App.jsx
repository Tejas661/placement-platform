import RecruiterDashboard from "./RecruiterDashboard";
import PostJob from "./PostJob";
import { useState } from "react";
import MockInterview from "./MockInterview";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import {
  Eye,
  EyeOff,
  User,
  Lock,
  ArrowRight,
  Check,
} from "lucide-react";

import Dashboard from "./Dashboard";
import Jobs from "./Jobs";
import ResumeAnalyzer from "./ResumeAnalyzer";
import CareerRoadmap from "./CareerRoadmap";
import CodeReview from "./CodeReview";

const API = "http://127.0.0.1:8000/api";

const JOURNEY = [
  { label: "Registered" },
  { label: "Applied" },
  { label: "Shortlisted" },
  { label: "Offer Received" },
];

// =========================
// LOGIN + REGISTER
// =========================

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState("idle");

  const [isRegister, setIsRegister] = useState(false);
  const [role, setRole] = useState("student");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (status !== "idle") return;

    setStatus("loading");

    try {
      // =========================
      // REGISTER
      // =========================

      if (isRegister) {
        const response = await fetch(`${API}/accounts/signup/`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: username.trim(),
            password,
            role,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || data.message || "Registration failed"
          );
        }

        alert("Registration successful! Please login.");

        setIsRegister(false);
        setPassword("");
        setStatus("idle");
        return;
      }

      // =========================
      // LOGIN
      // =========================

      const response = await fetch(`${API}/accounts/token/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Invalid username or password"
        );
      }

      // Store JWT tokens
      localStorage.setItem("access_token", data.access);

      if (data.refresh) {
        localStorage.setItem("refresh_token", data.refresh);
      }

      // =========================
      // GET USER ROLE
      // =========================

      const roleResponse = await fetch(`${API}/accounts/role/`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${data.access}`,
        },
      });

      const roleData = await roleResponse.json();

      if (!roleResponse.ok) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");

        throw new Error(
          roleData.error ||
            "User role not found. Please check your account role."
        );
      }

      localStorage.setItem("user_role", roleData.role);

      setStatus("done");

      // Redirect according to role
      if (roleData.role === "recruiter") {
        window.location.href = "/recruiter-dashboard";
      } else if (roleData.role === "student") {
        window.location.href = "/dashboard";
      } else {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user_role");

        throw new Error("Invalid user role.");
      }
    } catch (error) {
      setStatus("idle");
      alert(error.message || "Something went wrong.");
      console.error(error);
    }
  };

  return (
    <div className="pp-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

        * {
          box-sizing: border-box;
        }

        .pp-root {
          min-height: 100vh;
          width: 100%;
          display: flex;
          background: #0A0F1E;
          font-family: 'Inter', sans-serif;
          color: #EDF1F8;
        }

        .pp-left {
          position: relative;
          flex: 1.1;
          min-width: 0;
          padding: 56px 48px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background:
            radial-gradient(circle at 15% 8%, rgba(242,184,75,0.10), transparent 45%),
            linear-gradient(180deg, #0D1426 0%, #0A0F1E 100%);
          overflow: hidden;
          border-right: 1px solid rgba(255,255,255,0.06);
        }

        .pp-dotgrid {
          position: absolute;
          inset: 0;
          background-image: radial-gradient(
            rgba(255,255,255,0.055) 1px,
            transparent 1px
          );
          background-size: 26px 26px;
          mask-image: radial-gradient(
            ellipse at 30% 20%,
            black 10%,
            transparent 65%
          );
          pointer-events: none;
        }

        .pp-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          z-index: 1;
        }

        .pp-brand-mark {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: linear-gradient(135deg, #F2B84B, #C98A2C);
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Sora', sans-serif;
          font-weight: 700;
          font-size: 16px;
          color: #0A0F1E;
          letter-spacing: -0.5px;
          box-shadow: 0 0 24px rgba(242,184,75,0.35);
        }

        .pp-brand-name {
          font-family: 'JetBrains Mono', monospace;
          font-size: 13px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #8792A6;
        }

        .pp-headline {
          z-index: 1;
          max-width: 420px;
          margin-top: 40px;
        }

        .pp-headline h1 {
          font-family: 'Sora', sans-serif;
          font-weight: 600;
          font-size: 40px;
          line-height: 1.15;
          margin: 0 0 14px 0;
          letter-spacing: -0.5px;
        }

        .pp-headline .accent {
          color: #F2B84B;
        }

        .pp-headline p {
          font-size: 15px;
          color: #8792A6;
          line-height: 1.6;
          margin: 0;
        }

        .pp-journey {
          z-index: 1;
          margin-top: 48px;
          display: flex;
          flex-direction: column;
          gap: 0;
        }

        .pp-step {
          display: flex;
          align-items: center;
          gap: 18px;
          position: relative;
          padding-bottom: 34px;
        }

        .pp-step:last-child {
          padding-bottom: 0;
        }

        .pp-step-line {
          position: absolute;
          left: 10px;
          top: 24px;
          bottom: -10px;
          width: 1px;
          background: linear-gradient(
            180deg,
            rgba(255,255,255,0.16),
            rgba(255,255,255,0.04)
          );
        }

        .pp-step:last-child .pp-step-line {
          display: none;
        }

        .pp-node {
          width: 21px;
          height: 21px;
          border-radius: 50%;
          border: 1.5px solid rgba(255,255,255,0.22);
          background: #0A0F1E;
          flex-shrink: 0;
          z-index: 1;
        }

        .pp-node.pp-active {
          border-color: #F2B84B;
          background: #F2B84B;
          box-shadow:
            0 0 0 4px rgba(242,184,75,0.16),
            0 0 18px rgba(242,184,75,0.55);
          animation: pp-pulse 2.4s ease-in-out infinite;
        }

        @keyframes pp-pulse {
          0%, 100% {
            box-shadow:
              0 0 0 4px rgba(242,184,75,0.16),
              0 0 18px rgba(242,184,75,0.55);
          }

          50% {
            box-shadow:
              0 0 0 7px rgba(242,184,75,0.10),
              0 0 26px rgba(242,184,75,0.75);
          }
        }

        .pp-step-label {
          font-family: 'JetBrains Mono', monospace;
          font-size: 13px;
          color: #8792A6;
          letter-spacing: 0.02em;
        }

        .pp-step.pp-active .pp-step-label {
          color: #F2B84B;
        }

        .pp-foot {
          z-index: 1;
          font-size: 12px;
          color: #4B5468;
          font-family: 'JetBrains Mono', monospace;
        }

        .pp-right {
          flex: 1;
          min-width: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 40px;
          background: #0A0F1E;
        }

        .pp-card {
          width: 100%;
          max-width: 380px;
          animation: pp-rise 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        @keyframes pp-rise {
          from {
            opacity: 0;
            transform: translateY(14px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .pp-card-eyebrow {
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #F2B84B;
          margin-bottom: 10px;
        }

        .pp-card h2 {
          font-family: 'Sora', sans-serif;
          font-size: 26px;
          font-weight: 600;
          margin: 0 0 8px 0;
          letter-spacing: -0.3px;
        }

        .pp-card .pp-sub {
          font-size: 14px;
          color: #8792A6;
          margin: 0 0 26px 0;
        }

        .pp-field {
          position: relative;
          margin-bottom: 20px;
        }

        .pp-field-icon {
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          color: #5B6579;
          transition: color 0.2s ease;
        }

        .pp-field input {
          width: 100%;
          background: #121B2E;
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 10px;
          padding: 17px 16px 17px 46px;
          font-size: 14.5px;
          color: #EDF1F8;
          font-family: 'Inter', sans-serif;
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .pp-field input::placeholder {
          color: #4B5468;
        }

        .pp-field input:focus {
          border-color: #F2B84B;
          background: #141F36;
          box-shadow: 0 0 0 3.5px rgba(242,184,75,0.12);
        }

        .pp-select {
          width: 100%;
          background: #121B2E;
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 10px;
          padding: 16px;
          font-size: 14px;
          color: #EDF1F8;
          font-family: 'Inter', sans-serif;
          outline: none;
        }

        .pp-eye-btn {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: #5B6579;
          cursor: pointer;
          padding: 4px;
          display: flex;
        }

        .pp-row {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 26px;
        }

        .pp-forgot {
          font-size: 13px;
          color: #8792A6;
          text-decoration: none;
          cursor: pointer;
        }

        .pp-forgot:hover {
          color: #F2B84B;
        }

        .pp-submit {
          width: 100%;
          padding: 15px;
          border-radius: 10px;
          border: none;
          background: linear-gradient(135deg, #F2B84B, #D9962F);
          color: #14100A;
          font-family: 'Sora', sans-serif;
          font-weight: 600;
          font-size: 14.5px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: transform 0.15s ease, box-shadow 0.2s ease;
          box-shadow: 0 8px 24px rgba(242,184,75,0.18);
        }

        .pp-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 10px 28px rgba(242,184,75,0.3);
        }

        .pp-submit:disabled {
          cursor: not-allowed;
          opacity: 0.8;
        }

        .pp-spinner {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid rgba(20,16,10,0.3);
          border-top-color: #14100A;
          animation: pp-spin 0.7s linear infinite;
        }

        @keyframes pp-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .pp-divider {
          display: flex;
          align-items: center;
          gap: 14px;
          margin: 28px 0 20px 0;
        }

        .pp-divider span {
          font-size: 12px;
          color: #4B5468;
          font-family: 'JetBrains Mono', monospace;
        }

        .pp-divider .pp-line {
          flex: 1;
          height: 1px;
          background: rgba(255,255,255,0.08);
        }

        .pp-signup {
          text-align: center;
          font-size: 13.5px;
          color: #8792A6;
        }

        .pp-signup button {
          background: none;
          border: none;
          padding: 0;
          color: #F2B84B;
          font: inherit;
          font-weight: 500;
          cursor: pointer;
        }

        .pp-signup button:hover {
          text-decoration: underline;
        }

        @media (max-width: 860px) {
          .pp-left {
            display: none;
          }

          .pp-right {
            padding: 24px;
          }
        }
      `}</style>

      <div className="pp-left">
        <div className="pp-dotgrid" />

        <div className="pp-brand">
          <div className="pp-brand-mark">PP</div>
          <div className="pp-brand-name">Placement Platform</div>
        </div>

        <div className="pp-headline">
          <h1>
            Every offer starts
            <br />
            <span className="accent">with one login.</span>
          </h1>

          <p>
            Track applications, interviews and offers from every recruiter
            on campus, in one place.
          </p>
        </div>

        <div className="pp-journey">
          {JOURNEY.map((step, i) => (
            <div
              key={step.label}
              className={`pp-step ${
                i === JOURNEY.length - 1 ? "pp-active" : ""
              }`}
            >
              <div className="pp-step-line" />

              <div
                className={`pp-node ${
                  i === JOURNEY.length - 1 ? "pp-active" : ""
                }`}
              />

              <span className="pp-step-label">{step.label}</span>
            </div>
          ))}
        </div>

        <div className="pp-foot">
          CAMPUS RECRUITMENT · 2026 SEASON
        </div>
      </div>

      <div className="pp-right">
        <form className="pp-card" onSubmit={handleSubmit}>
          <div className="pp-card-eyebrow">
            Student &amp; Recruiter Access
          </div>

          <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>

          <p className="pp-sub">
            {isRegister
              ? "Register to start using the placement platform."
              : "Sign in to continue to your dashboard."}
          </p>

          {isRegister && (
            <div className="pp-field">
              <select
                className="pp-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-label="Select account role"
              >
                <option value="student">Student</option>
                <option value="recruiter">Recruiter</option>
              </select>
            </div>
          )}

          <div className="pp-field">
            <User size={17} className="pp-field-icon" />

            <input
              type="text"
              placeholder="Username or roll number"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="pp-field">
            <Lock size={17} className="pp-field-icon" />

            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isRegister ? "new-password" : "current-password"}
              style={{ paddingRight: "44px" }}
              required
              minLength={isRegister ? 8 : undefined}
            />

            <button
              type="button"
              className="pp-eye-btn"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {!isRegister && (
            <div className="pp-row">
              <a
                className="pp-forgot"
                onClick={() =>
                  alert("Please contact the administrator to reset your password.")
                }
              >
                Forgot password?
              </a>
            </div>
          )}

          <button
            type="submit"
            className="pp-submit"
            disabled={status !== "idle"}
          >
            {status === "idle" && (
              <>
                {isRegister ? "Create Account" : "Login"}
                <ArrowRight size={16} />
              </>
            )}

            {status === "loading" && <span className="pp-spinner" />}

            {status === "done" && (
              <>
                Signed in
                <Check size={16} />
              </>
            )}
          </button>

          <div className="pp-divider">
            <span className="pp-line" />
            <span>{isRegister ? "ALREADY REGISTERED?" : "NEW HERE"}</span>
            <span className="pp-line" />
          </div>

          <div className="pp-signup">
            {isRegister ? "Already have an account? " : "Don't have an account? "}

            <button
              type="button"
              onClick={() => {
                setIsRegister((prev) => !prev);
                setStatus("idle");
                setPassword("");
                setShowPassword(false);
              }}
            >
              {isRegister ? "Login here" : "Register here"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================
// RECRUITER DASHBOARD PLACEHOLDER
// =========================


// =========================
// PROTECTED ROUTE
// =========================

function ProtectedRoute({ children, allowedRoles }) {
  const token = localStorage.getItem("access_token");
  const role = localStorage.getItem("user_role");

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <Navigate
        to={role === "recruiter" ? "/recruiter-dashboard" : "/dashboard"}
        replace
      />
    );
  }

  return children;
}

// =========================
// APP
// =========================

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/mock-interview" element={<MockInterview />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/jobs"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <Jobs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/roadmap"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <CareerRoadmap />
            </ProtectedRoute>
          }
        />

        <Route
          path="/code-review"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <CodeReview />
            </ProtectedRoute>
          }
        />

        <Route
          path="/resume-analyzer"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <ResumeAnalyzer />
            </ProtectedRoute>
          }
        />

        <Route
          path="/recruiter-dashboard"
          element={
            <ProtectedRoute allowedRoles={["recruiter"]}>
              <RecruiterDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/recruiter/post-job"
          element={
            <ProtectedRoute allowedRoles={["recruiter"]}>
              <PostJob />
            </ProtectedRoute>
          }
        />
        

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;