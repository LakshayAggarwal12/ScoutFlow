import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createTask } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { IconAlert, IconBrain, IconChevronRight, IconShield, IconSparkles, IconTarget } from "../components/icons.jsx";

const EXAMPLE_PROMPTS = [
  {
    label: "Jobs",
    prompt: "Find 30 remote backend engineering jobs posted in the last 7 days. Return company name, role, location, salary, posting date and application URL.",
  },
  {
    label: "Startups",
    prompt: "Find 20 AI startups in India that raised funding in 2024. Return company name, industry, founding year, funding amount, location, and website.",
  },
  {
    label: "Research",
    prompt: "Find 15 recent research papers on large language models published in 2024. Return title, authors, abstract summary, publication date, and link.",
  },
  {
    label: "Leads",
    prompt: "Find 25 SaaS companies in Bangalore. Return company name, product description, employee count, website, and LinkedIn URL.",
  },
  {
    label: "Internships",
    prompt: "Find 50 AI/ML internships in India posted in the last 7 days. Return company, role, location, stipend, posting date and application URL.",
  },
];

const PIPELINE_NOTES = [
  {
    icon: IconBrain,
    title: "Interpreted, not guessed",
    desc: "Your requirement is parsed into a structured spec — entity, fields, location, time window, and quantity.",
  },
  {
    icon: IconTarget,
    title: "Planned, then executed",
    desc: "A multi-step workflow of predefined operations runs in the background, from source discovery to storage.",
  },
  {
    icon: IconShield,
    title: "Verified and traceable",
    desc: "Rows are deduplicated, validated, and linked back to their original source URL for full provenance.",
  },
];

export default function CreateTask() {
  const [prompt, setPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { notify } = useToast();

  async function handleSubmit(e) {
    e.preventDefault();
    if (!prompt.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const task = await createTask(prompt.trim());
      notify("Collection started — running now", "success");
      navigate(`/tasks/${task.id}`);
    } catch (err) {
      const message = err.response?.data?.error || err.message;
      setError(message);
      notify(message, "error");
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Workspace"
        title="New Collection"
        description="Describe the data you need in plain language. ScoutFlow interprets your requirement, plans a collection workflow, and runs it automatically."
      />

      <div className="page page-lg">
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Composer — main focus area */}
          <div className="lg:col-span-3">
            <form onSubmit={handleSubmit}>
              <div className="card">
                {/* Header */}
                <div className="border-b border-border px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <label htmlFor="task-prompt" className="section-title block">
                        Data requirement
                      </label>
                      <p className="section-sub">
                        Specify entity, fields, quantity, location, and time window.
                      </p>
                    </div>
                    <span className="tag shrink-0 tabular-nums">{prompt.length} chars</span>
                  </div>
                </div>

                {/* Input */}
                <div className="p-5">
                  <textarea
                    id="task-prompt"
                    className="textarea min-h-[220px] font-sans text-sm leading-relaxed"
                    placeholder="e.g. Find 30 remote backend engineering jobs posted in the last 7 days. Return company, role, location, salary and application URL."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    autoFocus
                  />

                  {error && (
                    <div className="mt-3 flex items-start gap-2.5 rounded-md border border-danger-subtle bg-danger-subtle p-3 text-sm text-danger-text">
                      <IconAlert size={14} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="hidden items-center gap-1.5 text-xs text-ink-lighter sm:flex">
                      <span className="kbd">Ctrl</span>
                      <span className="kbd">↵</span>
                      <span>to submit</span>
                    </p>
                    <div className="flex items-center gap-2">
                      {prompt && (
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() => setPrompt("")}
                          disabled={submitting}
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={submitting || !prompt.trim()}
                        className="btn-primary"
                      >
                        {submitting ? (
                          <>
                            <span className="spinner" />
                            Starting…
                          </>
                        ) : (
                          <>
                            <IconSparkles size={15} />
                            Start Collection
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </form>

            {/* Pipeline explanation */}
            <div className="mt-4 card card-pad">
              <h2 className="section-title">What happens after you submit</h2>
              <ul className="mt-4 space-y-4">
                {PIPELINE_NOTES.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex gap-3.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-active text-ink-muted">
                      <Icon size={15} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-muted">{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Example prompts */}
          <div className="lg:col-span-2">
            <div className="card overflow-hidden">
              <div className="panel-head">
                <div>
                  <h2 className="section-title">Example requests</h2>
                  <p className="section-sub">Click one to load it into the editor</p>
                </div>
              </div>
              <div className="divide-y divide-border">
                {EXAMPLE_PROMPTS.map((example) => {
                  const isActive = prompt === example.prompt;
                  return (
                    <button
                      key={example.label}
                      type="button"
                      onClick={() => setPrompt(example.prompt)}
                      aria-pressed={isActive}
                      className={`block w-full px-4 py-4 text-left transition-colors ${
                        isActive
                          ? "bg-accent-subtle"
                          : "hover:bg-surface-hover"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-semibold uppercase tracking-widest ${
                          isActive ? "text-accent-text" : "text-ink-muted"
                        }`}>
                          {example.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isActive && (
                            <span className="badge badge-accent">Loaded</span>
                          )}
                          <IconChevronRight size={12} className="text-ink-lighter" />
                        </div>
                      </div>
                      <span className="mt-2 line-clamp-3 block text-xs leading-relaxed text-ink-muted">
                        {example.prompt}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tips */}
            <div className="mt-4 rounded-lg border border-border bg-surface-hover p-4">
              <p className="eyebrow">Tips for better results</p>
              <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-lighter" />
                  Specify an exact quantity (e.g., "50 jobs")
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-lighter" />
                  Include a time window when relevant (e.g., "last 7 days")
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-lighter" />
                  List the exact fields you want returned
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-lighter" />
                  Include location or geography when applicable
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
