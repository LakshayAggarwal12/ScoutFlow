import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getStats, listTasks } from "../api/client.js";
import StatusBadge from "../components/StatusBadge.jsx";
import { SkeletonStat } from "../components/Skeleton.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import {
  IconActivity,
  IconChevronRight,
  IconDatabase,
  IconSparkles,
  IconTable,
  IconTasks,
} from "../components/icons.jsx";
import { relativeTime } from "../lib/format.js";

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [activeTasks, setActiveTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [statsData, activeData] = await Promise.all([
        getStats(),
        listTasks({ status: "RUNNING", limit: 5 }),
      ]);
      setStats(statsData);
      setActiveTasks(activeData?.items || []);
      setError(null);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Poll every 3s only while there are active tasks
  useEffect(() => {
    if (activeTasks.length === 0) return;
    const id = setInterval(loadAll, 3000);
    return () => clearInterval(id);
  }, [activeTasks.length, loadAll]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Workspace"
        title="Overview"
        description="Real-time summary of your data collection activity."
        actions={
          <Link to="/create" className="btn-primary">
            <IconSparkles size={15} />
            New Collection
          </Link>
        }
      />

      <div className="page page-lg">
        {loading && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonStat key={i} />
            ))}
          </div>
        )}

        {!loading && error && (
          <ErrorState message={error} onRetry={loadAll} />
        )}

        {!loading && !error && stats && (
          <>
            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={IconTasks} label="Total Tasks" value={stats.totalTasks} tone="slate" hint="All time" />
              <StatCard
                icon={IconActivity}
                label="Active Tasks"
                value={stats.activeTasks}
                tone="accent"
                hint={stats.activeTasks > 0 ? "Running now" : "None running"}
              />
              <StatCard icon={IconDatabase} label="Datasets" value={stats.datasets} tone="emerald" hint="Versions stored" />
              <StatCard icon={IconTable} label="Records" value={stats.records} tone="neutral" hint="Validated rows" />
            </div>

            {/* Running tasks live feed */}
            {activeTasks.length > 0 && (
              <section className="mt-6">
                <div className="card overflow-hidden">
                  <div className="panel-head">
                    <div className="flex items-center gap-3">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-accent opacity-60 animate-ping" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
                      </span>
                      <div>
                        <h2 className="section-title">Running Now</h2>
                        <p className="section-sub">Live status · auto-refreshes every 3s</p>
                      </div>
                    </div>
                    <span className="badge badge-accent">{activeTasks.length} active</span>
                  </div>
                  <div className="divide-y divide-border">
                    {activeTasks.map((task) => (
                      <Link
                        key={task.id}
                        to={`/tasks/${task.id}`}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-surface-hover"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm text-ink-muted font-medium">
                          {task.prompt}
                        </span>
                        <div className="flex shrink-0 items-center gap-3">
                          <StatusBadge status={task.status} />
                          <IconChevronRight size={14} className="text-ink-lighter" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Recent tasks */}
            <section className="mt-6">
              <div className="card overflow-hidden">
                <div className="panel-head">
                  <div>
                    <h2 className="section-title">Recent Collections</h2>
                    <p className="section-sub">Your five most recent data collection runs</p>
                  </div>
                  <Link to="/tasks" className="btn-ghost btn-sm">
                    View all
                    <IconChevronRight size={13} />
                  </Link>
                </div>

                {stats.recentTasks.length === 0 ? (
                  <div className="p-8">
                    <EmptyState
                      icon={IconSparkles}
                      title="No collections yet"
                      description="Create your first collection to start gathering real data."
                      action={
                        <Link to="/create" className="btn-primary">
                          <IconSparkles size={15} />
                          Start Collecting
                        </Link>
                      }
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {stats.recentTasks.map((task) => (
                      <Link
                        key={task.id}
                        to={`/tasks/${task.id}`}
                        className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-hover"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">
                            {task.prompt}
                          </span>
                          <span className="mt-1 block text-xs text-ink-lighter">
                            {relativeTime(task.createdAt)}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <StatusBadge status={task.status} />
                          {task.status === "COMPLETED" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                navigate(`/tasks/${task.id}/dataset`);
                              }}
                              className="btn-secondary btn-sm"
                            >
                              Dataset
                              <IconChevronRight size={12} />
                            </button>
                          )}
                          <IconChevronRight
                            size={14}
                            className="text-ink-lighter opacity-0 transition-opacity group-hover:opacity-100"
                          />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Quick action CTA */}
            <section className="mt-6">
              <div className="flex items-center gap-5 rounded-lg border border-border bg-surface px-6 py-5 shadow-sm">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink">Ready to collect?</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Describe what you need in plain language and ScoutFlow builds the collection pipeline automatically.
                  </p>
                </div>
                <Link to="/create" className="btn-primary shrink-0">
                  <IconSparkles size={15} />
                  New Collection
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
