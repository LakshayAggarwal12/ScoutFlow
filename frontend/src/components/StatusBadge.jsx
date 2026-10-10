import { statusLabel } from "../lib/status.js";

const NEUTRAL = {
  chip: "badge-neutral",
  dot: "bg-ink-lighter",
};

const STYLES = {
  DRAFT: NEUTRAL,
  QUEUED: {
    chip: "badge-warning",
    dot: "bg-warning",
  },
  PLANNING: {
    chip: "badge-warning",
    dot: "bg-warning animate-pulse",
  },
  RETRY_SCHEDULED: {
    chip: "badge-warning",
    dot: "bg-warning",
  },
  PARTIAL: {
    chip: "badge-warning",
    dot: "bg-warning",
  },
  PENDING: NEUTRAL,
  RUNNING: {
    chip: "badge-accent",
    dot: "bg-accent animate-pulse",
  },
  PLANNED: {
    chip: "badge-accent",
    dot: "bg-accent",
  },
  COMPLETED: {
    chip: "badge-success",
    dot: "bg-success",
  },
  COLLECTED: {
    chip: "badge-success",
    dot: "bg-success",
  },
  VALID: {
    chip: "badge-success",
    dot: "bg-success",
  },
  FAILED: {
    chip: "badge-danger",
    dot: "bg-danger",
  },
  INVALID: {
    chip: "badge-danger",
    dot: "bg-danger",
  },
  CANCELLED: NEUTRAL,
};

export default function StatusBadge({ status, showDot = true, className = "" }) {
  const style = STYLES[status] || NEUTRAL;
  return (
    <span className={`badge ${style.chip} ${className}`} title={status}>
      {showDot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />}
      {statusLabel(status)}
    </span>
  );
}
