import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { IconSparkles, IconArrowRight, IconTarget, IconDatabase, IconActivity, IconLayers, IconTerminal } from "../components/icons.jsx";

const PIPELINE_STEPS = [
  { id: 1, label: "Intent", desc: "Natural language requirement", icon: <IconTerminal size={16} /> },
  { id: 2, label: "Plan", desc: "AI workflow orchestration", icon: <IconActivity size={16} /> },
  { id: 3, label: "Collect", desc: "Multi-source discovery", icon: <IconTarget size={16} /> },
  { id: 4, label: "Structure", desc: "Entity extraction & schema", icon: <IconLayers size={16} /> },
  { id: 5, label: "Dataset", desc: "Validated and deduplicated", icon: <IconDatabase size={16} /> },
];

export default function Landing() {
  const [activeStep, setActiveStep] = useState(1);

  // Simple interval to cycle through steps for the interactive hero diagram
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev >= 5 ? 1 : prev + 1));
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-background text-ink font-sans selection:bg-accent-subtle selection:text-accent-text">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-border bg-background px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={24} className="text-accent" />
            <span className="text-sm font-semibold tracking-wide">ScoutFlow</span>
          </div>
          
          <div className="flex items-center gap-4 sm:gap-6">
            <ThemeToggle />
            <div className="hidden h-4 w-px bg-border sm:block" />
            <Link to="/login" className="text-sm font-medium text-ink-muted hover:text-ink transition-colors">
              Log in
            </Link>
            <Link to="/register" className="btn-primary">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-2">
          {/* Left: Copy */}
          <div className="flex flex-col justify-center px-6 py-20 lg:px-12 lg:py-32 xl:px-20 animate-slide-in-left">
            <div className="mb-6 flex items-center gap-2">
              <span className="badge badge-accent"><IconSparkles size={12} className="mr-1" /> Autonomous Data Collection</span>
            </div>
            
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl xl:text-6xl text-ink">
              From a question to a dataset.<br className="hidden lg:block" />
              <span className="text-ink-muted"> Without building another scraper.</span>
            </h1>
            
            <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-muted sm:text-lg">
              Describe the information you need. ScoutFlow plans the workflow, collects data from relevant sources, validates the results, and brings everything into one traceable dataset.
            </p>
            
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link to="/register" className="btn-primary btn-lg group">
                Start Collecting
                <IconArrowRight size={16} className="ml-1 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#how-it-works" className="btn-secondary btn-lg">
                See How It Works
              </a>
            </div>
          </div>
          
          {/* Right: Interactive Diagram */}
          <div className="relative flex items-center justify-center border-l-0 border-border bg-surface-hover p-6 lg:border-l lg:p-12">
            <div className="w-full max-w-md animate-fade-in" style={{ animationDelay: '200ms' }}>
              <div className="card overflow-hidden">
                <div className="border-b border-border bg-surface px-4 py-3 flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <div className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                    <div className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                    <div className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                  </div>
                  <div className="ml-2 text-[11px] font-mono text-ink-muted">pipeline_execution_trace</div>
                </div>
                
                <div className="p-5">
                  <div className="mb-6">
                    <p className="eyebrow mb-2">Requirement Input</p>
                    <div className="rounded-md border border-border bg-surface-hover px-4 py-3 text-sm italic text-ink-muted">
                      "Find remote backend engineers with Rust experience who contributed to open source last month."
                    </div>
                  </div>
                  
                  <div className="relative">
                    {/* Connecting Line */}
                    <div className="absolute bottom-4 left-[15px] top-4 w-px bg-border" />
                    
                    <div className="flex flex-col gap-4">
                      {PIPELINE_STEPS.map((step) => {
                        const isActive = step.id === activeStep;
                        const isPast = step.id < activeStep;
                        return (
                          <div key={step.id} className="relative flex items-start gap-4 transition-all duration-300">
                            <div className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${
                              isActive ? "border-accent bg-accent-subtle text-accent-text ring-4 ring-accent-subtle" :
                              isPast ? "border-border-strong bg-surface-active text-ink" :
                              "border-border bg-surface text-ink-muted"
                            }`}>
                              {step.icon}
                            </div>
                            <div className={`flex flex-col pt-1 transition-opacity duration-300 ${isActive || isPast ? "opacity-100" : "opacity-40"}`}>
                              <span className={`text-sm font-semibold ${isActive ? "text-accent-text" : "text-ink"}`}>
                                {step.label}
                              </span>
                              <span className="text-xs text-ink-muted">{step.desc}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Explanation */}
      <section id="how-it-works" className="border-b border-border bg-background py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="eyebrow mb-3 text-accent">Intelligence Architecture</h2>
            <p className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Engineered for precision.</p>
            <p className="mt-4 text-lg leading-relaxed text-ink-muted">
              Data collection usually involves maintaining fragile scrapers, writing normalization scripts, and manually deduplicating records. ScoutFlow replaces all of that with one intelligent pipeline.
            </p>
          </div>
          
          <div className="mx-auto mt-16 max-w-5xl">
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {/* Feature 1 */}
              <div className="card card-pad card-hover flex flex-col items-start text-left">
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-surface-active text-ink">
                  <IconTarget size={20} />
                </div>
                <h3 className="text-base font-semibold text-ink">Multi-Source Discovery</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  The AI identifies the best APIs, search engines, and web sources for your request. It automatically paginates and handles rate limits.
                </p>
              </div>
              
              {/* Feature 2 */}
              <div className="card card-pad card-hover flex flex-col items-start text-left">
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-surface-active text-ink">
                  <IconLayers size={20} />
                </div>
                <h3 className="text-base font-semibold text-ink">Semantic Extraction</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Unstructured data is mapped into a strict schema. We use LLMs for extraction, guaranteeing typed, structured fields ready for analysis.
                </p>
              </div>
              
              {/* Feature 3 */}
              <div className="card card-pad card-hover flex flex-col items-start text-left">
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-surface-active text-ink">
                  <IconDatabase size={20} />
                </div>
                <h3 className="text-base font-semibold text-ink">Automated Curation</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Records are deterministically deduplicated and validated against rules. You receive a clean dataset, with provenance links attached to every row.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-surface py-24 sm:py-32">
        <div className="mx-auto max-w-4xl px-6 text-center lg:px-8">
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Stop building scrapers.<br /> Start collecting intelligence.
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-ink-muted">
            Join researchers, data engineers, and analysts who use ScoutFlow to automate their data acquisition pipelines.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link to="/register" className="btn-primary btn-lg">
              Create Free Account
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2 text-sm font-medium text-ink-muted">
            <Logo size={16} className="text-ink-muted" />
            <span>ScoutFlow &copy; {new Date().getFullYear()}</span>
          </div>
          <div className="text-xs text-ink-lighter">
            A research instrument for structured data intelligence.
          </div>
        </div>
      </footer>
    </div>
  );
}
