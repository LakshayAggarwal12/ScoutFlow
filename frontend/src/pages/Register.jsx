import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Logo from "../components/Logo.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { IconArrowLeft, IconLayers } from "../components/icons.jsx";

export default function Register() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      notify("Account created! Welcome to ScoutFlow.", "success");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || err.message || "Registration failed";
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
            <IconLayers size={24} className="text-accent" />
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-ink">
            Structured Data Collection
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-muted">
            Transform natural language into robust, multi-source data pipelines. Automate extraction, validation, and deduplication.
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
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Create account</h1>
            <p className="mt-2 text-sm text-ink-muted">Start running AI workflows today</p>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-md border border-danger-subtle bg-danger-subtle p-3 text-sm text-danger-text">
              <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label" htmlFor="reg-name">
                Full Name <span className="text-ink-lighter font-normal">(optional)</span>
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                className="input"
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="reg-email">
                Work Email
              </label>
              <input
                id="reg-email"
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
              <label className="label" htmlFor="reg-password">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 mt-2 text-sm"
            >
              {loading && <span className="spinner mr-2" />}
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-ink-muted">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
