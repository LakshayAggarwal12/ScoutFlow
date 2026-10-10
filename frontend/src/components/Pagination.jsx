import { IconChevronLeft, IconChevronRight } from "./icons.jsx";
import { formatNumber } from "../lib/format.js";

export default function Pagination({
  page,
  totalPages,
  total,
  unit = "item",
  onChange,
  loading = false,
  className = "",
}) {
  const pages = Math.max(1, totalPages || 1);
  const countLabel =
    typeof total === "number" ? `${formatNumber(total)} ${unit}${total === 1 ? "" : "s"}` : null;

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-between gap-3 text-[12px] text-ink-muted ${className}`}
    >
      <p className="tabular-nums">
        {countLabel}
        {countLabel && <span className="mx-1.5 text-ink-lighter">·</span>}
        Page <span className="font-medium text-ink">{page}</span> of {pages}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={loading || page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <IconChevronLeft size={13} />
          Prev
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={loading || page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Next
          <IconChevronRight size={13} />
        </button>
      </div>
    </nav>
  );
}
