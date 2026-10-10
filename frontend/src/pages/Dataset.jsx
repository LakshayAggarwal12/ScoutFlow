import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getRecords, getDatasetVersions, getTask, getDownloadToken, exportCsvUrl, exportJsonUrl, exportXlsxUrl } from "../api/client.js";
import StatusBadge from "../components/StatusBadge.jsx";
import MockDataBadge from "../components/MockDataBadge.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import SearchInput from "../components/SearchInput.jsx";
import { IconDownload, IconExternal, IconFilter, IconTable, IconX } from "../components/icons.jsx";
import { formatDateTime, formatNumber, hostOf, titleCase } from "../lib/format.js";

const PAGE_SIZE = 10;

// 0-1 confidence score → whole percentage for display.
function confidencePct(value) {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (Number.isNaN(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n * 100)));
}

function confidenceTone(pct) {
  if (pct === null) return "bg-border-strong";
  if (pct >= 90) return "bg-success";
  if (pct >= 60) return "bg-warning";
  return "bg-danger";
}

// Download link built from a short-lived token. Until the token arrives the
// link is inert instead of firing an unauthenticated request.
function ExportLink({ id, token, buildUrl, children }) {
  const ready = Boolean(token);
  return (
    <a
      href={ready ? buildUrl(id, token) : "#"}
      download={ready}
      aria-disabled={!ready}
      onClick={(e) => {
        if (!ready) e.preventDefault();
      }}
      className="btn-secondary btn-sm"
    >
      {children}
    </a>
  );
}

export default function Dataset() {
  const { id } = useParams();
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [version, setVersion] = useState(undefined);
  const [versions, setVersions] = useState([]);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [requestedFields, setRequestedFields] = useState([]);
  const [requestedLimit, setRequestedLimit] = useState(null);
  const [downloadToken, setDownloadToken] = useState(null);

  useEffect(() => {
    getDatasetVersions(id).then(setVersions).catch(() => {});
    // Requested fields order the table columns honestly (requested fields
    // stay visible even when a page's records lack them), and the requested
    // limit lets us show "12 / 50" instead of implying the run was complete.
    getTask(id)
      .then((t) => {
        setRequestedFields(t?.structuredRequirement?.fields || []);
        setRequestedLimit(t?.structuredRequirement?.limit ?? null);
      })
      .catch(() => {});
  }, [id]);

  // Short-lived export token: fetched on mount, refreshed before it expires.
  useEffect(() => {
    let alive = true;
    const refresh = () => getDownloadToken().then((t) => alive && setDownloadToken(t)).catch(() => {});
    refresh();
    const interval = setInterval(refresh, 8 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [id]);

  // Escape closes the record drawer.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e) => {
      if (e.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected]);

  function load() {
    setLoading(true);
    setError(null);
    getRecords(id, {
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      location: location || undefined,
      status: status || undefined,
      sort,
      version,
    })
      .then(setData)
      .catch((e) => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }

  useEffect(load, [id, page, search, location, status, sort, version]);

  // Columns = requested fields (in requirement order, always shown) plus any
  // extra keys the AI returned on this page. Previously columns came from
  // items[0] alone, so records with different shapes displayed blanks.
  const columns = (() => {
    const present = new Set();
    (data?.items || []).forEach((item) => Object.keys(item.data || {}).forEach((k) => present.add(k)));
    const ordered = [];
    const add = (key) => {
      if (key && !ordered.includes(key)) ordered.push(key);
    };
    requestedFields.forEach(add);
    [...present].forEach(add);
    return ordered;
  })();
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const hasFilters = Boolean(search || location || status || sort !== "newest");

  return (
    <div className="page page-full animate-fade-in">
      <PageHeader
        back={{ to: `/tasks/${id}`, label: "Back to task" }}
        eyebrow="Dataset"
        title={
          <span className="flex flex-wrap items-center gap-3">
            Dataset Explorer
            {data?.usedMockData && <MockDataBadge />}
          </span>
        }
        description="Browse, filter and export the validated records collected for this task."
        meta={
          data ? (
            <>
              <span className="tag tabular-nums">v{data.datasetVersion}</span>
              <span className="text-[12px] text-ink-lighter">
                {formatNumber(data.total)} {data.total === 1 ? "record" : "records"}
                {requestedLimit ? ` of ${formatNumber(requestedLimit)} requested` : ""}
              </span>
            </>
          ) : null
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {versions.length > 1 && (
              <select
                className="select w-auto max-w-[190px]"
                value={version ?? ""}
                onChange={(e) => {
                  setPage(1);
                  setVersion(e.target.value ? parseInt(e.target.value, 10) : undefined);
                }}
                aria-label="Dataset version"
              >
                <option value="">Latest (v{versions[0]?.version})</option>
                {versions.map((v) => (
                  <option key={v.id} value={v.version}>
                    v{v.version} ({v._count.records} records)
                  </option>
                ))}
              </select>
            )}
            <ExportLink id={id} token={downloadToken} buildUrl={exportCsvUrl}>
              <IconDownload size={14} />
              CSV
            </ExportLink>
            <ExportLink id={id} token={downloadToken} buildUrl={exportJsonUrl}>
              <IconDownload size={14} />
              JSON
            </ExportLink>
            <a
              href={downloadToken ? exportXlsxUrl(id, downloadToken) : "#"}
              download={Boolean(downloadToken)}
              aria-disabled={!downloadToken}
              onClick={(e) => {
                if (!downloadToken) e.preventDefault();
              }}
              className="btn-accent btn-sm"
            >
              <IconDownload size={14} />
              XLSX
            </a>
          </div>
        }
      />

      {/* Filters */}
      <div className="card mt-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[12px] font-medium text-ink-muted sm:flex">
            <IconFilter size={14} />
            Filters
          </span>
          <SearchInput
            className="w-full sm:w-auto sm:flex-1 sm:max-w-xs"
            value={search}
            onChange={(value) => {
              setPage(1);
              setSearch(value);
            }}
            placeholder="Search dataset..."
            aria-label="Search records"
          />
          <input
            className="input w-full sm:w-auto"
            placeholder="Location filter"
            value={location}
            onChange={(e) => {
              setPage(1);
              setLocation(e.target.value);
            }}
            aria-label="Filter by location"
          />
          <select
            className="select w-auto"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            aria-label="Filter by validation status"
          >
            <option value="">All statuses</option>
            <option value="VALID">Valid</option>
            <option value="PARTIAL">Partial</option>
            <option value="INVALID">Invalid</option>
          </select>
          <select
            className="select w-auto"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort records"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
          {hasFilters && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => {
                setPage(1);
                setSearch("");
                setLocation("");
                setStatus("");
                setSort("newest");
              }}
            >
              <IconX size={14} />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="mt-4">
        {loading && <SkeletonTable rows={PAGE_SIZE} cols={6} />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && data && data.items.length === 0 && (
          <EmptyState
            icon={IconTable}
            title="No records match these filters"
            description="Try clearing the search, location, or status filters."
            action={
              hasFilters ? (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => {
                    setPage(1);
                    setSearch("");
                    setLocation("");
                    setStatus("");
                    setSort("newest");
                  }}
                >
                  <IconX size={14} />
                  Clear filters
                </button>
              ) : null
            }
          />
        )}
        {!loading && !error && data && data.items.length > 0 && (
          <>
            <div className="card overflow-hidden">
              <div className="table-scroll scroll-thin">
                <table className="table">
                  <thead>
                    <tr className="thead-row">
                      {columns.map((col) => (
                        <th key={col} className="th">
                          {titleCase(col)}
                        </th>
                      ))}
                      <th className="th">Validation</th>
                      <th className="th">Confidence</th>
                      <th className="th text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((record) => {
                      const pct = confidencePct(record.confidence);
                      return (
                        <tr
                          key={record.id}
                          className="tr cursor-pointer"
                          onClick={() => setSelected(record)}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelected(record);
                            }
                          }}
                        >
                          {columns.map((col) => (
                            <td
                              key={col}
                              className="td max-w-[260px] truncate text-ink"
                              title={record.data[col] != null ? String(record.data[col]) : undefined}
                            >
                              {record.data[col] ?? <span className="text-ink-lighter">—</span>}
                            </td>
                          ))}
                          <td className="td">
                            <StatusBadge status={record.validationStatus} />
                          </td>
                          <td className="td">
                            {pct === null ? (
                              <span className="text-ink-lighter">—</span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="meter w-14">
                                  <span className={`meter-fill ${confidenceTone(pct)}`} style={{ width: `${pct}%` }} />
                                </span>
                                <span className="text-[12px] tabular-nums text-ink-muted">{pct}%</span>
                              </div>
                            )}
                          </td>
                          <td className="td text-right">
                            {record.source?.url ? (
                              <a
                                href={record.source.url}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline"
                                title={record.source.url}
                              >
                                {hostOf(record.source.url)}
                                <IconExternal size={12} />
                              </a>
                            ) : (
                              <span className="text-[12px] text-ink-lighter">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <Pagination
              className="mt-4"
              page={page}
              totalPages={totalPages}
              total={data.total}
              unit="record"
              onChange={setPage}
              loading={loading}
            />
          </>
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-neutral-950/40 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setSelected(null)}
          role="presentation"
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Record details"
            className="scroll-thin flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-border bg-surface shadow-pop animate-slide-in-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-surface px-5 py-4 backdrop-blur">
              <div className="min-w-0">
                <p className="eyebrow">Record</p>
                <h2 className="mt-1 text-[14px] font-semibold text-ink">Record Details</h2>
                <p className="mt-0.5 font-mono text-[11px] text-ink-lighter">
                  {selected.id.slice(0, 12)}…
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn-icon-sm"
                aria-label="Close record details"
              >
                <IconX size={16} />
              </button>
            </div>

            <div className="px-5 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selected.validationStatus} />
                {confidencePct(selected.confidence) !== null && (
                  <span className="tag tabular-nums">Confidence {confidencePct(selected.confidence)}%</span>
                )}
                {selected.createdAt && (
                  <span className="tag">Ingested {formatDateTime(selected.createdAt)}</span>
                )}
              </div>

              <dl className="mt-5 divide-y divide-border">
                {Object.entries(selected.data).map(([key, value]) => (
                  <div key={key} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 py-2.5">
                    <dt className="text-[12px] font-medium text-ink-muted">{titleCase(key)}</dt>
                    <dd className="min-w-0 break-words text-[13px] text-ink">
                      {value ?? <span className="text-ink-lighter">—</span>}
                    </dd>
                  </div>
                ))}
              </dl>

              {selected.validationErrors && selected.validationErrors.length > 0 && (
                <div className="mt-5 rounded-md border border-warning-subtle bg-warning-subtle p-3.5">
                  <p className="text-[12px] font-semibold text-warning-text">Validation notes</p>
                  <ul className="mt-1.5 space-y-1 text-[12px] text-warning-text">
                    {selected.validationErrors.map((e, i) => (
                      <li key={i}>• {e}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.source?.url && (
                <div className="mt-5">
                  <p className="text-[12px] font-medium text-ink-muted">Provenance</p>
                  <a
                    href={selected.source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 flex items-start gap-2 rounded-md border border-border p-3 text-[12px] text-accent transition-colors duration-150 hover:border-accent-subtle hover:bg-accent-subtle"
                  >
                    <IconExternal size={14} className="mt-0.5 shrink-0" />
                    <span className="min-w-0 break-all">{selected.source.url}</span>
                  </a>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
