import { Link } from "react-router-dom";
import Logo from "../components/Logo.jsx";

const STEPS = [
  {
    icon: "📝",
    title: "Describe in plain language",
    desc: "Tell ScoutFlow what data you need - jobs, startups, research, contacts - in natural language.",
  },
  {
    icon: "🤖",
    title: "AI plans the workflow",
    desc: "The AI parses your requirement, designs a multi-step collection workflow, and runs it in the background.",
  },
  {
    icon: "🔍",
    title: "Real data collected & cleaned",
    desc: "Sources are hit, data extracted, deduplicated, validated, and scored for confidence - automatically.",
  },
  {
    icon: "📊",
    title: "Explore & export",
    desc: "Browse records with search/filter/sort, view source provenance, and export to CSV, JSON or XLSX.",
  },
];

const FEATURES = [
  { label: "Multi-source collection", desc: "Combines public APIs and configurable search providers" },
  { label: "AI-powered extraction", desc: "Groq LLM structures raw content into typed fields" },
  { label: "Deduplication", desc: "Explainable key-based dedup removes noise before storage" },
  { label: "Validation & confidence", desc: "Rule-based validation scores every record 0–1" },
  { label: "Full provenance", desc: "Every record links back to its source URL" },
  { label: "Dataset versioning", desc: "Each re-run creates a new version - compare anytime" },
  { label: "Background workers", desc: "BullMQ queue with retries, cancellation, status polling" },
  { label: "Export anywhere", desc: "CSV, JSON, and XLSX with one click" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-slate-950 text-white relative overflow-hidden">
      {/* Dynamic Backgrounds */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-0 inset-x-0 h-[600px] glow-accent" />
        <div className="absolute inset-0 grid-pattern opacity-40" />
      </div>

      {/* Nav */}
      <header className="border-b border-white/10 sticky top-0 z-30 bg-slate-950/60 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
            <Logo size={28} />
            <span className="font-bold tracking-tight text-white text-lg">ScoutFlow</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-medium text-slate-300 hover:text-white transition-colors duration-150">
              Log in
            </Link>
            <Link
              to="/register"
              className="text-sm bg-accent hover:bg-accent-400 text-white px-5 py-2 rounded-full font-medium transition-all duration-300 shadow-[0_0_15px_rgba(99,102,241,0.5)] hover:shadow-[0_0_25px_rgba(99,102,241,0.7)] hover:-translate-y-0.5"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 pt-32 pb-24 text-center">
        <div className="inline-flex items-center gap-2 bg-accent-900/40 border border-accent-500/30 text-accent-300 text-xs font-semibold px-4 py-2 rounded-full mb-10 shadow-inner backdrop-blur-sm animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse" />
          Next-Gen Data Collection
        </div>
        <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight leading-tight text-white max-w-4xl mx-auto animate-slide-up">
          Turn any request into a <br/>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent-400 to-fuchsia-400">
            structured dataset
          </span>
        </h1>
        <p className="mt-8 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed animate-fade-in" style={{ animationDelay: '150ms' }}>
          Describe what you need in plain English. ScoutFlow&apos;s AI pipeline collects, cleans,
          deduplicates, and validates the data - then delivers a searchable, exportable dataset.
        </p>
        <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-5 animate-slide-up" style={{ animationDelay: '300ms' }}>
          <Link
            to="/register"
            className="bg-gradient-to-r from-accent-600 to-accent px-8 py-4 rounded-full font-bold text-base transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.8)] w-full sm:w-auto text-center"
          >
            Start Building Free
          </Link>
          <Link
            to="/login"
            className="bg-slate-900/50 backdrop-blur-sm border border-white/10 hover:border-white/30 hover:bg-slate-800 text-slate-300 hover:text-white px-8 py-4 rounded-full font-bold text-base transition-all duration-300 w-full sm:w-auto text-center"
          >
            Sign In
          </Link>
        </div>

        {/* Floating Example prompt card */}
        <div className="mt-20 max-w-3xl mx-auto animate-fade-in" style={{ animationDelay: '450ms' }}>
          <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-left shadow-2xl relative overflow-hidden group hover:border-accent-500/50 transition-colors duration-500">
            <div className="absolute top-0 right-0 p-32 bg-accent-500/10 blur-[100px] rounded-full group-hover:bg-accent-500/20 transition-all duration-500" />
            <p className="text-xs text-accent-400 mb-4 font-mono uppercase tracking-widest font-semibold flex items-center gap-2">
              <IconSparkles size={14} /> Example request
            </p>
            <p className="text-slate-200 text-lg leading-relaxed font-medium">
              &ldquo;Find 50 remote backend engineering jobs posted in the last 7 days. Return company name, role, location, salary range, posting date, and application URL.&rdquo;
            </p>
            <div className="mt-8 flex items-center gap-3 flex-wrap">
              <span className="text-xs bg-emerald-950/60 text-emerald-400 border border-emerald-800/50 px-3 py-1 rounded-full font-medium shadow-sm">17 records collected</span>
              <span className="text-xs bg-accent-950/60 text-accent-400 border border-accent-800/50 px-3 py-1 rounded-full font-medium shadow-sm">0 duplicates</span>
              <span className="text-xs bg-slate-800/80 text-slate-300 border border-white/5 px-3 py-1 rounded-full font-medium">Confidence 0.95</span>
              <span className="text-xs bg-slate-800/80 text-slate-300 border border-white/5 px-3 py-1 rounded-full font-medium">CSV · JSON · XLSX</span>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 border-t border-white/5 py-24 bg-slate-950/50">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 text-white">The Collection Pipeline</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((step, i) => (
              <div key={i} className="bg-slate-900/40 backdrop-blur-md border border-white/10 rounded-2xl p-8 hover:-translate-y-2 hover:bg-slate-900/80 hover:border-accent-500/30 transition-all duration-300 group">
                <div className="text-4xl mb-6 transform group-hover:scale-110 transition-transform duration-300 origin-bottom-left">{step.icon}</div>
                <div className="text-xs font-mono text-accent-400 mb-3 tracking-widest uppercase font-semibold">Phase {i + 1}</div>
                <h3 className="font-semibold text-white mb-3 text-lg">{step.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="relative z-10 border-t border-white/5 py-24">
        <div className="absolute inset-0 grid-pattern opacity-20 pointer-events-none" />
        <div className="max-w-6xl mx-auto px-6 relative">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 text-white">Built for scale and precision</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((f) => (
              <div key={f.label} className="bg-slate-900/50 backdrop-blur-sm border border-white/5 rounded-xl p-6 hover:border-white/15 transition-colors duration-300">
                <p className="text-base font-semibold text-white mb-2">{f.label}</p>
                <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 border-t border-white/5 py-32 text-center overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-3xl h-[400px] bg-accent-600/20 blur-[120px] rounded-full pointer-events-none" />
        <div className="max-w-2xl mx-auto px-6 relative">
          <h2 className="text-4xl md:text-5xl font-extrabold mb-6 tracking-tight text-white">Ready to streamline your data?</h2>
          <p className="text-lg text-slate-400 mb-10 leading-relaxed">Create an account and run your first AI workflow in under a minute. No credit card required.</p>
          <Link
            to="/register"
            className="inline-block bg-white text-ink px-10 py-4 rounded-full font-bold text-base transition-all duration-300 hover:bg-slate-200 hover:shadow-[0_0_30px_rgba(255,255,255,0.3)] hover:-translate-y-1"
          >
            Start Your First Task
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-10 bg-slate-950">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3 text-slate-400 font-medium text-sm">
            <Logo size={20} />
            <span>ScoutFlow &copy; {new Date().getFullYear()}</span>
          </div>
          <p className="text-xs text-slate-600">Built with Node.js, Python FastAPI, Groq, Neon PostgreSQL, React</p>
        </div>
      </footer>
    </div>
  );
}

function IconSparkles({ size = 24, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </svg>
  );
}
