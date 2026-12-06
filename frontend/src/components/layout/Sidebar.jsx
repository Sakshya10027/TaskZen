import { NavLink } from "react-router-dom";
import {
  BarChart3,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  User,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import BrandMark from "../ui/BrandMark";

const NAV_ITEMS = [
  { to: "/", label: "Tasks", icon: LayoutDashboard, end: true },
  { to: "/board", label: "Kanban board", icon: KanbanSquare },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: User },
];

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-chrome)] md:flex">
      <div className="flex h-14 items-center border-b border-[var(--border-hairline)] px-5">
        <BrandMark size={20} />
      </div>

      <div className="flex flex-1 flex-col px-3 py-5">
        <div className="mb-2 px-2.5 text-[12px] font-medium text-[var(--text-muted)]">
          Workspace
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[14px] font-medium transition-[background-color,color,border-color] duration-150 ease-zen ${
                  isActive
                    ? "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
                    : "border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center">
                    <Icon
                      size={17}
                      strokeWidth={1.5}
                      className={
                        isActive
                          ? "text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]"
                      }
                    />
                  </span>
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-3 pt-6">
          {user && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                  {user.name}
                </span>
                <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--accent-ink)]">
                  {user.xp ?? 0} XP
                </span>
              </div>
              <div className="mt-0.5 truncate text-[12px] capitalize text-[var(--text-muted)]">
                {user.role || "Member"}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={logout}
            className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-transparent px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-[background-color,color] duration-150 ease-zen hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]"
          >
            <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[var(--text-muted)]">
              <LogOut size={16} strokeWidth={1.5} />
            </span>
            <span>Log out</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
