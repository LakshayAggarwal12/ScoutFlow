// Skeleton primitives for loading states
function SkeletonBase({ className = "" }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function SkeletonLine({ className = "" }) {
  return <SkeletonBase className={`h-3 rounded ${className}`} />;
}

export function SkeletonStat() {
  return (
    <div className="stat-tile">
      <div className="flex items-start gap-4">
        <SkeletonBase className="h-10 w-10 rounded-lg" />
        <div className="flex-1 space-y-2.5 pt-1">
          <SkeletonBase className="h-3 w-20 rounded" />
          <SkeletonBase className="h-6 w-14 rounded" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card card-pad space-y-3">
      <SkeletonBase className="h-4 w-36 rounded" />
      <SkeletonBase className="h-3 w-full rounded" />
      <SkeletonBase className="h-3 w-4/5 rounded" />
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-border bg-surface-hover px-4 py-3">
        <div className="flex gap-4">
          {Array.from({ length: cols }).map((_, i) => (
            <SkeletonBase key={i} className="h-2.5 w-20 rounded" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex gap-4 px-4 py-3.5">
            {Array.from({ length: cols }).map((_, j) => (
              <SkeletonBase
                key={j}
                className={`h-3 rounded ${j === 0 ? "flex-1" : "w-20 shrink-0"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonList({ rows = 5 }) {
  return (
    <div className="card divide-y divide-border overflow-hidden">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="flex-1 space-y-2">
            <SkeletonBase className="h-3 w-3/4 rounded" />
            <SkeletonBase className="h-2.5 w-1/3 rounded" />
          </div>
          <SkeletonBase className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
