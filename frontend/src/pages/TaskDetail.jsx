import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getTask, getLogs, getDataset, cancelTask, runTask, getSourceHealth, deleteTask } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import PipelineChecklist from "../components/PipelineChecklist.jsx";
import { SkeletonCard } from "../components/Skeleton.jsx";
import ErrorState from "../components/ErrorState.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import PageHeader from "../components/PageHeader.jsx";
import {
  IconActivity,
  IconArrowUpRight,
  IconCopy,
  IconLayers,
  IconRefresh,
  IconStop,
  IconTable,
  IconTerminal,
  IconTrash,
} from "../components/icons.jsx";
import { formatNumber, formatTime, relativeTime, shortId } from "../lib/format.js";

const ACTIVE_STATUSES = ["PLANNING", "QUEUED", "RUNNING"];

function logTone(status) {
  if (status === "ERROR" || status === "FAILED") return "text-danger-text";
  if (status === "RETRY_SCHEDULED") return "text-warning-text";
  if (status === "RUNNING") return "text-accent-text";
  return "text-ink-muted";
}

function logDot(status) {
  if (status === "ERROR" || status === "FAILED") return "bg-danger";
  if (status === "RETRY_SCHEDULED") return "bg-warning";
  if (status === "RUNNING") return "bg-accent animate-pulse";
  return "bg-success";
}

export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [task, setTask] = useState(null);
  const [logs, setLogs] = useState([]);
  const [dataset, setDataset] = useState(null);
  const [sourceHealth, setSourceHealth] = useState(null);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [taskData, logsData] = await Promise.all([getTask(id), getLogs(id)]);
      setTask(taskData);
      setLogs(logsData);
      if (!["DRAFT", "PLANNING", "QUEUED"].includes(taskData.status)) {
        getSourceHealth(id).then(setSourceHealth).catch(() => { });
      }
      if (taskData.status === "COMPLETED") {
        getDataset(id)
          .then(setDataset)
          .catch(() => setDataset(null));
      } else {
        setDataset(null);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  }, [id]);

  const taskStatus = task?.status;

  useEffect(() => {
    refresh();
    const shouldPoll = () =>
      !taskStatus || ACTIVE_STATUSES.includes(taskStatus) || taskStatus === "DRAFT" || taskStatus === "QUEUED";

    const interval = setInterval(() => {
      if (document.hidden || !shouldPoll()) return;
      refresh();
    }, 3000);

    const onVisibilityChange = () => {
      if (!document.hidden && shouldPoll()) refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refresh, taskStatus]);

  async function handleRetry() {
    setActionLoading("retry");
    try {
      await runTask(id);
      notify("Task re-queued", "success");
      await refresh();
    } catch (err) {
      notify(err.response?.data?.error || err.message, "error");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCancel() {
    setActionLoading("cancel");
    try {
      await cancelTask(id);
      notify("Cancellation requested", "info");
      await refresh();
    } catch (err) {
      notify(err.response?.data?.error || err.message, "error");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleDelete() {
    setActionLoading("delete");
    try {
      await deleteTask(id);
      notify("Task deleted", "success");
      navigate("/history");
    } catch (err) {
      notify(err.response?.data?.error || err.message, "error");
      setActionLoading(null);
      setConfirmDelete(false);
    }
  }

  async function copyRequirement() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(task.structuredRequirement, null, 2));
      notify("Requirement JSON copied", "success");
    } catch {
      notify("Copy failed — select the text manually", "error");
    }
  }

  if (error) {
    return (
      <div className="animate-fade-in">
        <PageHeader title="Task Detail" back={{ to: "/tasks", label: "All tasks" }} />
        <div className="page page-md">
          <ErrorState message={error} onRetry={refresh} />
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="animate-fade-in">
        <div className="border-b border-border bg-surface px-8 py-4">
          <div className="h-4 w-24 skeleton rounded mb-3" />
          <div className="h-5 w-80 skeleton rounded" />
        </div>
        <div className="page page-md space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  const stats = logs.find((l) => l.step === "PIPELINE" && l.status === "COMPLETED")?.metadata;
  const isActive = ACTIVE_STATUSES.includes(task.status);
  const usedMockData = dataset
    ? dataset.usedMockData
    : logs.some((l) => l.message?.toLowerCase().includes("demo"));
  const totalChecked = stats ? (stats.valid || 0) + (stats.partial || 0) + (stats.invalid || 0) : 0;
  const pct = (value) => (totalChecked > 0 ? Math.round((value / totalChecked) * 100) : 0);

  return (
    <div className="animate-fade-in">
      <PageHeader
        back={{ to: "/tasks", label: "All tasks" }}
        eyebrow="Task"
        title={task.prompt}
        meta={
          <>
            <span className="tag font-mono" title={task.id}>
              {shortId(task.id, 10)}…
            </span>
            <span className="text-[11px] text-ink-lighter">
              Created {relativeTime(task.createdAt)}
            </span>
            {task.retryCount > 0 && <span className="tag">Rerun #{task.retryCount}</span>}
            <StatusBadge status={task.status} />
            {usedMockData && (
              <span className="badge badge-warning">Demo data</span>
            )}
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isActive && (
              <button
                className="btn-danger btn-sm"
                disabled={actionLoading || task.cancelRequested}
                onClick={handleCancel}
              >
                {actionLoading === "cancel" || task.cancelRequested ? (
                  <>
                    <span className="spinner" />
                    Cancelling…
                  </>
                ) : (
                  <>
                    <IconStop size={13} />
                    Cancel
                  </>
                )}
              </button>
            )}
            {task.status === "FAILED" && (
              <button className="btn-secondary btn-sm" disabled={actionLoading} onClick={handleRetry}>
                {actionLoading === "retry" ? (
                  <><span className="spinner" />Retrying…</>
                ) : (
                  <><IconRefresh size={13} />Retry</>
                )}
              </button>
            )}
            {task.status === "COMPLETED" && (
              <button className="btn-secondary btn-sm" disabled={actionLoading} onClick={handleRetry}>
                {actionLoading === "retry" ? (
                  <><span className="spinner" />Starting…</>
                ) : (
                  <><IconRefresh size={13} />Rerun</>
                )}
              </button>
            )}
            <Link to={`/tasks/${id}/workflow`} className="btn-secondary btn-sm">
              <IconLayers size={13} />
              Workflow
            </Link>
            {task.status === "COMPLETED" && (
              <Link to={`/tasks/${id}/dataset`} className="btn-primary btn-sm">
                <IconTable size={13} />
                View Dataset
              </Link>
            )}
            {!isActive && (
              <button
                className="btn-ghost btn-sm hover:text-danger hover:bg-danger-subtle"
                onClick={() => setConfirmDelete(true)}
              >
                <IconTrash size={13} />
                Delete
              </button>
            )}
          </div>
        }
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this task?"
        description="This permanently removes the task, its workflow history, sources, and dataset. This can't be undone."
        confirmLabel="Delete"
        danger
        loading={actionLoading === "delete"}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />

      <div className="page page-md">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Pipeline checklist */}
          <section className="card">
            <div className="panel-head">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-surface-active text-ink-muted">
                  <IconActivity size={14} />
                </span>
                <div>
                  <h2 className="section-title">Pipeline</h2>
                  <p className="section-sub">Stage-by-stage execution</p>
                </div>
              </div>
              {isActive && (
                <span className="badge badge-accent">live</span>
              )}
            </div>
            <div className="p-5">
              <PipelineChecklist logs={logs} taskStatus={task.status} />
            </div>
          </section>

          {/* Statistics */}
          <section className="card">
            <div className="panel-head">
              <div>
                <h2 className="section-title">Record Statistics</h2>
                <p className="section-sub">Counts from the last completed run</p>
              </div>
              {sourceHealth && (
                <Link to="/sources" className="btn-ghost btn-xs">
                  Source health
                  <IconArrowUpRight size={12} />
                </Link>
              )}
            </div>

            <div className="p-5">
              {stats ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div className="stat-tile">
                      <p className="stat-label">Discovered</p>
                      <p className="stat-value">{formatNumber(stats.discovered)}</p>
                    </div>
                    <div className="stat-tile">
                      <p className="stat-label">Valid</p>
                      <p className="stat-value text-success">{formatNumber(stats.valid)}</p>
                    </div>
                    <div className="stat-tile">
                      <p className="stat-label">Partial</p>
                      <p className="stat-value text-warning">{formatNumber(stats.partial)}</p>
                    </div>
                    <div className="stat-tile">
                      <p className="stat-label">Invalid</p>
                      <p className="stat-value text-danger">{formatNumber(stats.invalid)}</p>
                    </div>
                    <div className="stat-tile">
                      <p className="stat-label">Duplicates</p>
                      <p className="stat-value">{formatNumber(stats.duplicates)}</p>
                    </div>
                    <div className="stat-tile">
                      <p className="stat-label">Final records</p>
                      <p className="stat-value text-accent">{formatNumber(stats.final)}</p>
                    </div>
                  </div>

                  {totalChecked > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span>Validation mix</span>
                        <span className="tabular-nums">{formatNumber(totalChecked)} checked</span>
                      </div>
                      <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-surface-active">
                        <span className="bg-success" style={{ width: `${pct(stats.valid || 0)}%` }} />
                        <span className="bg-warning" style={{ width: `${pct(stats.partial || 0)}%` }} />
                        <span className="bg-danger" style={{ width: `${pct(stats.invalid || 0)}%` }} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-success" /> Valid {pct(stats.valid || 0)}%
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-warning" /> Partial {pct(stats.partial || 0)}%
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-danger" /> Invalid {pct(stats.invalid || 0)}%
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-hover text-ink-muted">
                    <IconActivity size={16} />
                  </span>
                  <p className="text-[12px] text-ink-muted">
                    Statistics will appear once collection finishes.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Structured Requirement */}
        {task.structuredRequirement && (
          <section className="card mt-5">
            <div className="panel-head">
              <div>
                <h2 className="section-title">Structured Requirement</h2>
                <p className="section-sub">The specification the AI extracted from your prompt</p>
              </div>
              <button type="button" className="btn-secondary btn-xs" onClick={copyRequirement}>
                <IconCopy size={12} />
                Copy JSON
              </button>
            </div>
            <div className="p-5">
              <pre className="scroll-thin max-h-72 overflow-auto rounded-md border border-border bg-surface-hover p-4 font-mono text-[12px] leading-relaxed text-ink-muted">
                {JSON.stringify(task.structuredRequirement, null, 2)}
              </pre>
            </div>
          </section>
        )}

        {/* Execution Log */}
        <section className="card mt-5">
          <div className="panel-head">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-surface-active text-ink-muted">
                <IconTerminal size={14} />
              </span>
              <div>
                <h2 className="section-title">Execution Log</h2>
                <p className="section-sub">Step-by-step messages from the worker</p>
              </div>
            </div>
            <span className="tag tabular-nums">{logs.length} entries</span>
          </div>
          <div className="scroll-thin max-h-72 overflow-y-auto">
            {logs.length === 0 ? (
              <p className="p-5 text-[12px] text-ink-muted">No log entries yet.</p>
            ) : (
              <ul>
                {logs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start gap-3 border-b border-border px-4 py-2.5 last:border-0 hover:bg-surface-hover"
                  >
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${logDot(log.status)}`} />
                    <span className="w-24 shrink-0 truncate font-mono text-[10px] uppercase text-ink-lighter">
                      {log.step}
                    </span>
                    <span className={`min-w-0 flex-1 text-[12px] leading-relaxed ${logTone(log.status)}`}>
                      {log.message}
                    </span>
                    {log.createdAt && (
                      <span className="hidden shrink-0 font-mono text-[11px] tabular-nums text-ink-lighter sm:block">
                        {formatTime(log.createdAt)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
