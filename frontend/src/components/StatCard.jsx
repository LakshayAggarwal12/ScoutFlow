export default function StatCard({ icon: Icon, label, value, hint, tone = "neutral" }) {
  const tones = {
    neutral: { icon: "bg-surface-active text-ink-muted", value: "text-ink" },
    accent:  { icon: "bg-accent-subtle text-accent-text", value: "text-accent" },
    emerald: { icon: "bg-success-subtle text-success-text", value: "text-success" },
    amber:   { icon: "bg-warning-subtle text-warning-text", value: "text-warning" },
    red:     { icon: "bg-danger-subtle text-danger-text", value: "text-danger" },
    slate:   { icon: "bg-surface-active text-ink-muted", value: "text-ink" },
  };
  const t = tones[tone] || tones.neutral;

  return (
    <div className="stat-tile">
      <div className="flex items-start gap-4">
        {Icon && (
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${t.icon}`}>
            <Icon size={18} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="stat-label">{label}</p>
          <p className={`stat-value ${t.value}`}>{value ?? "—"}</p>
          {hint && <p className="mt-1 text-xs text-ink-lighter">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
