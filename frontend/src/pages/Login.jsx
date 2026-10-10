import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Logo from "../components/Logo.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { IconArrowLeft, IconDatabase } from "../components/icons.jsx";

export default function Login() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      notify("Welcome back!", "success");
      navigate(from, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || err.message || "Login failed";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-background font-sans">
      {/* Left Panel: Branding / Visual */}
      <div className="hidden w-1/2 flex-col justify-between border-r border-border bg-surface-hover p-12 lg:flex">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-ink transition-opacity hover:opacity-80">
            <Logo size={28} className="text-accent" />
            <span className="text-base font-semibold tracking-wide">ScoutFlow</span>
          </Link>
        </div>
        
        <div className="max-w-md animate-fade-in">
          <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-surface shadow-sm border border-border">
            <IconDatabase size={24} className="text-accent" />
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-ink">
            Intelligence at scale
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-muted">
            Access your research pipelines, manage automated data collections, and explore your generated datasets.
          </p>
        </div>
        
        <div className="flex items-center gap-4 text-sm font-medium text-ink-muted">
          <ThemeToggle />
          <span>ScoutFlow System</span>
        </div>
      </div>

      {/* Right Panel: Form */}
      <div className="flex w-full flex-col justify-center px-6 py-12 lg:w-1/2 lg:px-24">
        <div className="mx-auto w-full max-w-sm animate-slide-up">
          {/* Mobile Header (Hidden on Desktop) */}
          <div className="mb-10 flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex items-center gap-2 text-ink">
              <Logo size={24} className="text-accent" />
              <span className="font-semibold tracking-wide">ScoutFlow</span>
            </Link>
            <ThemeToggle />
          </div>

          <div className="mb-8">
            <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink lg:hidden">
              <IconArrowLeft size={14} /> Back to home
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Sign in</h1>
            <p className="mt-2 text-sm text-ink-muted">Continue to your workspace</p>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-md border border-danger-subtle bg-danger-subtle p-3 text-sm text-danger-text">
              <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label" htmlFor="login-email">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="input"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label mb-0" htmlFor="login-password">
                  Password
                </label>
                {/* Optional: Add forgot password link here later */}
              </div>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className="input mt-1.5"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 mt-2 text-sm"
            >
              {loading && <span className="spinner mr-2" />}
              {loading ? "Authenticating…" : "Sign In"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-ink-muted">
            Don't have an account?{" "}
            <Link to="/register" className="font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4">
              Request access
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
