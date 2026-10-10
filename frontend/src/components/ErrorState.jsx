import { IconAlert } from "./icons.jsx";

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-danger-subtle bg-danger-subtle text-danger">
        <IconAlert size={20} />
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">Something went wrong</p>
        {message && (
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-muted">{message}</p>
        )}
      </div>
      {onRetry && (
        <button type="button" className="btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
