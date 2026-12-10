import { useState } from "react";
import { ArrowRight, CircleAlert, Leaf, ShieldCheck, Sprout } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { v1Api } from "../api/v1Client";

const ROLE_DISPLAY_MAP = {
  SUPER_ADMIN: "Super Admin",
  CLUSTER_MANAGER: "Cluster Manager",
  ARTISAN: "Artisan",
  QUALITY_INSPECTOR: "Quality Inspector",
  PROCUREMENT_MANAGER: "Procurement Manager",
  CORPORATE_BUYER: "Corporate Buyer",
};

export default function LoginPage({ onLogin }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("CORPORATE_BUYER");
  const [loginRole, setLoginRole] = useState("SUPER_ADMIN");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === "register") {
      if (!trimmedName || !trimmedEmail || !password) {
        setError("Name, email, and password are required.");
        return;
      }
      if (password.length < 8) {
        setError("Password must contain at least 8 characters.");
        return;
      }
    } else if (!trimmedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const result = mode === "register"
        ? await v1Api.register({ name: trimmedName, email: trimmedEmail, password, role })
        : await v1Api.login({ email: trimmedEmail, password });

      if (!result?.token || !result?.user?.role) {
        throw new Error("Unexpected response from authentication server.");
      }
      if (mode === "login" && loginRole && result.user.role !== loginRole) {
        await v1Api.logout().catch(() => {});
        throw new Error(`Selected role does not match your account role (${ROLE_DISPLAY_MAP[result.user.role] || result.user.role}).`);
      }

      const displayRole = ROLE_DISPLAY_MAP[result.user.role] || result.user.role;
      localStorage.setItem("gramya.role", displayRole);
      if (result.user) {
        localStorage.setItem("gramya.user", JSON.stringify(result.user));
      }
      onLogin(displayRole);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand">
          <span className="login-brand-mark"><Sprout size={24} /></span>
          <span>gramya<small>ARTISAN INTELLIGENCE</small></span>
        </div>
        <div className="login-story">
          <span className="login-eyebrow"><Leaf size={14} /> MADE WITH MEANING</span>
          <h1>Good work.<br /><em>Rooted in</em><br />community.</h1>
          <p>Connecting corporate demand to the hands, skills and livelihoods of rural artisans.</p>
          <div className="login-impact-proof">
            <span><strong>30</strong><small>artisans</small></span>
            <i />
            <span><strong>3</strong><small>collectives</small></span>
            <i />
            <span><strong>8</strong><small>active orders</small></span>
          </div>
        </div>
        <div className="login-brand-foot">
          <span>Artisan-made, thoughtfully delivered.</span>
          <span>South India · Since 2024</span>
        </div>
        <span className="login-decoration login-decoration-one" />
        <span className="login-decoration login-decoration-two" />
      </section>

      <section className="login-form-panel">
        <div className="login-form-wrap">
          <span className="login-demo-label"><ShieldCheck size={14} /> SECURE WORKSPACE {mode === "register" ? "REGISTRATION" : "SIGN-IN"}</span>
          <h2>{mode === "register" ? "Create your account" : "Welcome to GRAMYA"}</h2>
          <p>
            {mode === "register"
              ? "Register as a Corporate Buyer or Artisan to access GRAMYA."
              : "Sign in with your GRAMYA account credentials to continue."}
          </p>

          <form className="form-grid" onSubmit={handleSubmit}>
            {mode === "register" && (
              <label className="form-field form-full">
                <span>Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Ananya Rao"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={submitting}
                  required
                />
              </label>
            )}
            <label className="form-field form-full">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="email"
                placeholder="you@gramya.org"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
                required
              />
            </label>
            <label className="form-field form-full">
              <span>Password</span>
              <input
                type="password"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={submitting}
                required
              />
            </label>
            {mode === "login" && (
              <label className="form-field form-full">
                <span>Role</span>
                <select value={loginRole} onChange={(event) => setLoginRole(event.target.value)} disabled={submitting}>
                  {Object.entries(ROLE_DISPLAY_MAP).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
            )}
            {mode === "register" && (
              <label className="form-field form-full">
                <span>Account role</span>
                <select
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  disabled={submitting}
                >
                  <option value="CORPORATE_BUYER">Corporate Buyer</option>
                  <option value="ARTISAN">Artisan</option>
                </select>
              </label>
            )}

            {error && (
              <div className="login-notice form-full" role="alert">
                <CircleAlert size={16} />
                <span><strong>{mode === "register" ? "Registration failed" : "Sign-in failed"}</strong><small>{error}</small></span>
              </div>
            )}

            <button
              type="submit"
              className="button button-primary form-full"
              disabled={submitting}
            >
              {submitting
                ? (mode === "register" ? "Creating account..." : "Signing in...")
                : (mode === "register" ? "Create account" : "Sign in")}{" "}
              <ArrowRight size={15} />
            </button>
          </form>

          <div className="login-back">
            {mode === "register" ? (
              <button type="button" className="text-button" onClick={() => switchMode("login")} disabled={submitting}>
                Already have an account? Sign in
              </button>
            ) : (
              <button type="button" className="text-button" onClick={() => switchMode("register")} disabled={submitting}>
                New to GRAMYA? Create an account
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
