"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [netid, setNetid] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: user } = await supabase
        .from("students")
        .select("*")
        .eq("netid", netid)
        .maybeSingle();

      if (user) {
        localStorage.setItem("studentData", JSON.stringify(user.data));
        document.cookie = "loggedIn=true; path=/";
        router.push("/student");
        return;
      }

      const res = await fetch("https://academia-scrapper.onrender.com/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: netid, password }),
      });

      const apiData = await res.json();

      if (apiData.status !== "success") {
        alert("Invalid credentials");
        return;
      }

      const { error: insertError } = await supabase
        .from("students")
        .insert([{ netid, password, data: apiData }]);

      if (insertError) {
        alert(insertError.message);
        return;
      }

      localStorage.setItem("studentData", JSON.stringify(apiData));
      document.cookie = "loggedIn=true; path=/";
      router.push("/student");
    } catch (err) {
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        .login-root {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1.5rem;
          font-family: 'DM Sans', sans-serif;
          background-color: #f0f6f8;
          background-image:
            radial-gradient(ellipse 80% 60% at 15% 10%, rgba(182,235,255,0.55) 0%, transparent 60%),
            radial-gradient(ellipse 60% 50% at 85% 90%, rgba(212,230,233,0.5) 0%, transparent 55%),
            radial-gradient(ellipse 50% 40% at 50% 50%, rgba(248,250,251,0.8) 0%, transparent 70%);
          position: relative;
          overflow: hidden;
        }

        /* Subtle grid texture */
        .login-root::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(40,91,108,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(40,91,108,0.04) 1px, transparent 1px);
          background-size: 40px 40px;
          pointer-events: none;
        }

        /* Floating orbs */
        .orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(60px);
          pointer-events: none;
          animation: float 8s ease-in-out infinite;
        }
        .orb-1 {
          width: 320px; height: 320px;
          background: rgba(182,235,255,0.35);
          top: -80px; left: -80px;
          animation-delay: 0s;
        }
        .orb-2 {
          width: 240px; height: 240px;
          background: rgba(40,91,108,0.12);
          bottom: -60px; right: -60px;
          animation-delay: -3s;
        }
        .orb-3 {
          width: 180px; height: 180px;
          background: rgba(212,230,233,0.45);
          top: 60%; left: 10%;
          animation-delay: -5s;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-20px) scale(1.03); }
        }

        /* Card */
        .card {
          position: relative;
          width: 100%;
          max-width: 420px;
          background: rgba(255,255,255,0.82);
          backdrop-filter: blur(20px) saturate(160%);
          -webkit-backdrop-filter: blur(20px) saturate(160%);
          border: 1px solid rgba(255,255,255,0.9);
          border-radius: 24px;
          padding: 2.5rem 2.25rem;
          box-shadow:
            0 4px 6px rgba(40,91,108,0.04),
            0 12px 30px rgba(40,91,108,0.09),
            0 1px 0px rgba(255,255,255,0.9) inset;
          animation: cardIn 0.55s cubic-bezier(0.22,1,0.36,1) both;
        }

        @keyframes cardIn {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }

        /* Logo badge */
        .logo-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 1.25rem;
        }
        .logo-badge {
          width: 52px; height: 52px;
          background: linear-gradient(135deg, #285b6c 0%, #1a3d4a 100%);
          border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.5rem;
          box-shadow:
            0 4px 12px rgba(40,91,108,0.35),
            0 1px 0 rgba(255,255,255,0.15) inset;
          animation: badgeIn 0.6s 0.15s cubic-bezier(0.22,1,0.36,1) both;
        }

        @keyframes badgeIn {
          from { opacity: 0; transform: scale(0.7) rotate(-8deg); }
          to   { opacity: 1; transform: scale(1)   rotate(0deg); }
        }

        /* Title block */
        .title-block {
          text-align: center;
          margin-bottom: 1.75rem;
          animation: fadeUp 0.5s 0.2s both;
        }
        .title-block h1 {
          font-size: 1.175rem;
          font-weight: 700;
          color: #17313f;
          letter-spacing: -0.3px;
          line-height: 1.3;
        }
        .title-block p {
          font-size: 0.78rem;
          color: #8fa8b0;
          margin-top: 0.3rem;
          font-weight: 400;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* Divider */
        .divider {
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(40,91,108,0.12), transparent);
          margin-bottom: 1.75rem;
        }

        /* Form */
        .form-group {
          margin-bottom: 1rem;
          animation: fadeUp 0.5s both;
        }
        .form-group:nth-child(1) { animation-delay: 0.25s; }
        .form-group:nth-child(2) { animation-delay: 0.3s; }
        .form-group:nth-child(3) { animation-delay: 0.35s; }

        .field-label-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.4rem;
        }
        .field-label {
          font-size: 0.65rem;
          font-weight: 700;
          color: #9bb5bd;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          font-family: 'DM Mono', monospace;
        }
        .field-action {
          font-size: 0.68rem;
          color: #285b6c;
          font-weight: 500;
          background: none;
          border: none;
          cursor: pointer;
          padding: 0;
          transition: opacity 0.15s;
        }
        .field-action:hover { opacity: 0.7; }

        /* Input wrapper with icon */
        .input-wrap {
          position: relative;
        }
        .input-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: #9bb5bd;
          font-size: 0.9rem;
          pointer-events: none;
          display: flex;
          align-items: center;
        }
        .input-suffix {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: #9bb5bd;
          font-size: 0.85rem;
          cursor: pointer;
          background: none;
          border: none;
          padding: 0;
          display: flex;
          align-items: center;
          transition: color 0.15s;
        }
        .input-suffix:hover { color: #285b6c; }

        .field-input {
          width: 100%;
          padding: 0.6rem 2.5rem 0.6rem 2.25rem;
          border: 1.5px solid #e4edf0;
          border-radius: 10px;
          background: #f7fbfc;
          font-size: 0.85rem;
          color: #17313f;
          font-family: 'DM Sans', sans-serif;
          outline: none;
          transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
        }
        .field-input::placeholder { color: #bdd0d6; }
        .field-input:focus {
          border-color: #285b6c;
          background: #fff;
          box-shadow: 0 0 0 3px rgba(40,91,108,0.1);
        }

        /* Login button */
        .btn-login {
          width: 100%;
          padding: 0.7rem;
          background: linear-gradient(135deg, #285b6c 0%, #1e4a59 100%);
          color: #fff;
          border: none;
          border-radius: 10px;
          font-size: 0.875rem;
          font-weight: 600;
          font-family: 'DM Sans', sans-serif;
          cursor: pointer;
          letter-spacing: 0.01em;
          transition: transform 0.15s, box-shadow 0.15s, opacity 0.15s;
          box-shadow: 0 4px 14px rgba(40,91,108,0.35), 0 1px 0 rgba(255,255,255,0.1) inset;
          position: relative;
          overflow: hidden;
          animation: fadeUp 0.5s 0.35s both;
        }
        .btn-login::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 60%);
          border-radius: inherit;
        }
        .btn-login:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(40,91,108,0.4);
        }
        .btn-login:active:not(:disabled) {
          transform: translateY(0);
          box-shadow: 0 2px 8px rgba(40,91,108,0.3);
        }
        .btn-login:disabled { opacity: 0.55; cursor: not-allowed; }

        /* Spinner */
        .spinner {
          display: inline-block;
          width: 14px; height: 14px;
          border: 2px solid rgba(255,255,255,0.35);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
          vertical-align: middle;
          margin-right: 6px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Footer links */
        .footer-links {
          text-align: center;
          font-size: 0.75rem;
          color: #8fa8b0;
          margin-top: 1.25rem;
          animation: fadeUp 0.5s 0.4s both;
        }
        .footer-links .link {
          color: #285b6c;
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
        }
        .footer-links .link:hover { text-decoration: underline; }

        .footer-meta {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          margin-top: 1rem;
          font-size: 0.65rem;
          color: #b0c8d0;
          animation: fadeUp 0.5s 0.45s both;
        }
        .footer-meta span { cursor: pointer; }
        .footer-meta span:hover { color: #285b6c; }
        .footer-sep { color: #dce8eb; }

        .status-badge {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.3rem;
          margin-top: 0.9rem;
          font-size: 0.65rem;
          font-family: 'DM Mono', monospace;
          color: #4caf7d;
          font-weight: 600;
          letter-spacing: 0.05em;
          animation: fadeUp 0.5s 0.5s both;
        }
        .status-dot {
          width: 6px; height: 6px;
          background: #4caf7d;
          border-radius: 50%;
          box-shadow: 0 0 0 2px rgba(76,175,125,0.25);
          animation: pulse 2s ease-in-out infinite;
        }
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 2px rgba(76,175,125,0.25); }
          50% { box-shadow: 0 0 0 5px rgba(76,175,125,0.1); }
        }

        /* Security note */
        .security-note {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(40,91,108,0.05);
          border: 1px solid rgba(40,91,108,0.1);
          border-radius: 8px;
          padding: 0.55rem 0.75rem;
          margin-bottom: 1.25rem;
          font-size: 0.72rem;
          color: #5b8896;
          animation: fadeUp 0.5s 0.3s both;
        }
        .security-note svg { flex-shrink: 0; }
      `}</style>

      <div className="login-root">
        {/* Background orbs */}
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />

        <div className="card">
          {/* Logo */}
          <div className="logo-wrap">
            <div className="logo-badge">🎓</div>
          </div>

          {/* Title */}
          <div className="title-block">
            <h1>Icebrkr Student Network</h1>
            <p>Enter your credentials to access the intranet</p>
          </div>

          <div className="divider" />

          {/* Security note */}
          <div className="security-note">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            Secured with end-to-end encryption · SSO via institutional portal
          </div>

          {/* Form */}
          <form onSubmit={handleLogin}>
            {/* Email */}
            <div className="form-group">
              <div className="field-label-row">
                <span className="field-label">Academic Email</span>
              </div>
              <div className="input-wrap">
                <span className="input-icon">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="name@university.edu"
                  value={netid}
                  onChange={(e) => setNetid(e.target.value)}
                  className="field-input"
                  required
                  autoComplete="username"
                />
              </div>
            </div>

            {/* Password */}
            <div className="form-group">
              <div className="field-label-row">
                <span className="field-label">Password</span>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="field-action"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="input-wrap">
                <span className="input-icon">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field-input"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="input-suffix"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit */}
            <div className="form-group">
              <button type="submit" className="btn-login" disabled={loading}>
                {loading ? (
                  <><span className="spinner" />Signing in…</>
                ) : (
                  "Login →"
                )}
              </button>
            </div>
          </form>

          {/* Footer */}
          <div className="footer-links">
            New to the network?{" "}
            <span className="link">Request Access</span>
          </div>

          <div className="footer-meta">
            <span>Privacy Policy</span>
            <span className="footer-sep">·</span>
            <span>Terms of Service</span>
            <span className="footer-sep">·</span>
            <span>Contact Helpdesk</span>
          </div>

          <div className="status-badge">
            <span className="status-dot" />
            SYSTEM STATUS: OPERATIONAL
          </div>
        </div>
      </div>
    </>
  );
}
