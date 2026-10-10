import { NavLink, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Logo from "./Logo.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import {
  IconClose,
  IconDashboard,
  IconDatabase,
  IconLogOut,
  IconSparkles,
  IconTasks,
  IconTerminal,
} from "./icons.jsx";

const NAV_GROUPS = [
  {
    label: "Workspace",
    links: [
      { to: "/dashboard", label: "Overview", icon: IconDashboard, end: true },
      { to: "/create", label: "New Collection", icon: IconSparkles },
      { to: "/tasks", label: "Tasks", icon: IconTasks },
    ],
  },
  {
    label: "Data",
    links: [
      { to: "/sources", label: "Sources", icon: IconDatabase },
      { to: "/history", label: "Execution Logs", icon: IconTerminal },
    ],
  },
];

function initialsFor(user) {
  const source = user?.name?.trim() || user?.email || "";
  if (!source) return "SF";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export default function Sidebar({ mobileOpen = false, onClose }) {
  const { user, logout } = useAuth();

  return (
    <>
      {/* Mobile scrim */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-neutral-950/40 backdrop-blur-sm transition-opacity duration-200 lg:hidden ${
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface transition-transform duration-200
          lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0
          ${mobileOpen ? "translate-x-0 shadow-pop" : "-translate-x-full"}`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-80" onClick={onClose}>
            <Logo size={24} className="text-accent" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold leading-none tracking-wide text-ink">
                ScoutFlow
              </span>
              <span className="mt-1 block text-[10px] text-ink-lighter leading-none uppercase tracking-widest font-medium">Data Intelligence</span>
            </span>
          </Link>
          <button type="button" onClick={onClose} className="btn-icon-sm lg:hidden" aria-label="Close navigation">
            <IconClose size={16} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="scroll-thin flex-1 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-6 last:mb-0">
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.links.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-all duration-200 ${
                        isActive
                          ? "bg-accent-subtle text-accent-text"
                          : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          size={16}
                          className={`shrink-0 transition-colors ${isActive ? "text-accent" : "text-ink-lighter group-hover:text-ink"}`}
                        />
                        <span className="truncate">{label}</span>
                        {isActive && (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: account */}
        <div className="border-t border-border bg-surface-hover px-4 py-4">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-lighter">System Settings</span>
            <ThemeToggle />
          </div>
          
          {user && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm transition-colors hover:border-border-strong">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-xs font-semibold text-accent-text ring-1 ring-accent-subtle">
                {initialsFor(user)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink leading-tight">{user.name || "User"}</p>
                <p className="truncate text-[11px] text-ink-muted leading-tight mt-0.5">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Log out"
                aria-label="Log out"
                className="btn-icon text-ink-muted hover:bg-danger-subtle hover:text-danger-text"
              >
                <IconLogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
