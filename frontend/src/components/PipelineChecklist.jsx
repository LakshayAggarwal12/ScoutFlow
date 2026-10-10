import { IconAlert, IconCheck } from "./icons.jsx";
import { relativeTime } from "../lib/format.js";

const STEP_ORDER = [
  { key: "REQUIREMENT", label: "Requirement understood" },
  { key: "PLANNING", label: "Workflow planned" },
  { key: "COLLECTION", label: "Sources collected" },
  { key: "EXTRACTION", label: "AI extraction" },
  { key: "NORMALIZATION", label: "Normalization" },
  { key: "DEDUPLICATION", label: "Deduplication" },
  { key: "VALIDATION", label: "Validation" },
  { key: "STORAGE", label: "Dataset stored" },
];

const NODE_STYLES = {
  done: "border-success-subtle bg-success-subtle text-success-text",
  active: "border-accent-subtle bg-accent-subtle text-accent-text ring-2 ring-accent-subtle",
  error: "border-danger-subtle bg-danger-subtle text-danger-text",
  pending: "border-border bg-surface text-ink-lighter",
};

const LABEL_STYLES = {
  done: "text-ink",
  active: "font-semibold text-accent-text",
  error: "font-semibold text-danger-text",
  pending: "text-ink-lighter",
};

function lastLogFor(logs, stepKey) {
  let found = null;
  for (const log of logs) {
    if (log.step === stepKey) found = log;
  }
  return found;
}

export default function PipelineChecklist({ logs, taskStatus }) {
  const completedSteps = new Set(logs.filter((l) => l.status === "COMPLETED").map((l) => l.step));
  const runningSteps = new Set(logs.filter((l) => l.status === "RUNNING").map((l) => l.step));
  const erroredSteps = new Set(logs.filter((l) => l.status === "ERROR" || l.status === "FAILED").map((l) => l.step));

  return (
    <ol>
      {STEP_ORDER.map((step, idx) => {
        let state = "pending";
        if (completedSteps.has(step.key)) state = "done";
        else if (runningSteps.has(step.key)) state = "active";
        else if (erroredSteps.has(step.key)) state = "error";

        const log = lastLogFor(logs, step.key);
        const isLast = idx === STEP_ORDER.length - 1;

        return (
          <li key={step.key} className="relative flex gap-3">
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute left-[14px] top-[32px] h-[calc(100%-1.5rem)] w-px ${
                  state === "done" ? "bg-success-subtle" : "bg-border-strong"
                }`}
              />
            )}
            <span
              className={`relative z-10 mt-0.5 flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold transition-colors duration-150 ${NODE_STYLES[state]}`}
            >
              {state === "done" ? (
                <IconCheck size={12} />
              ) : state === "error" ? (
                <IconAlert size={12} />
              ) : state === "active" ? (
                <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
              ) : (
                idx + 1
              )}
            </span>
            <div className={`min-w-0 flex-1 pb-4 ${LABEL_STYLES[state]}`}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-tight">
                <span>{step.label}</span>
                {state === "active" && (
                  <span className="tag bg-accent-subtle text-accent-text">running</span>
                )}
                {state === "error" && (
                  <span className="tag bg-danger-subtle text-danger-text">failed</span>
                )}
                {log?.createdAt && (
                  <span className="text-[11px] font-normal text-ink-lighter">
                    {relativeTime(log.createdAt)}
                  </span>
                )}
              </div>
              {log?.message && (
                <p
                  className="mt-0.5 truncate text-[12px] font-normal text-ink-muted"
                  title={log.message}
                >
                  {log.message}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
