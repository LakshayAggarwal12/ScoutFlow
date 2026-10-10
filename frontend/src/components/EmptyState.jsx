export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center gap-4 py-14 text-center">
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-hover text-ink-lighter">
          <Icon size={20} />
        </span>
      )}
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        {description && (
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-muted">{description}</p>
        )}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
