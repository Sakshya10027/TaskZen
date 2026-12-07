import { Link, useLocation } from "react-router-dom";
import ToggleTheme from "../ui/ToggleTheme";
import NotificationBell from "../ui/NotificationBell";
import BrandMark from "../ui/BrandMark";
import { useAuth } from "../../hooks/useAuth";

function getPageTitle(pathname) {
  if (pathname === "/") return "Tasks";
  if (pathname.startsWith("/board")) return "Kanban board";
  if (pathname === "/rooms") return "Rooms";
  if (pathname === "/rooms/new") return "Create room";
  if (pathname === "/rooms/join") return "Join room";
  if (pathname.startsWith("/rooms/")) return "Room workspace";
  if (pathname.startsWith("/analytics")) return "Analytics";
  if (pathname.startsWith("/profile")) return "Profile";
  if (pathname.startsWith("/tasks/")) return "Task detail";
  return "TaskZen";
}

export default function Topbar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const title = getPageTitle(pathname);

  const avatarSrc = user?.avatar?.startsWith("/uploads")
    ? `${import.meta.env.VITE_API_URL}${user.avatar}`
    : user?.avatar;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-sm md:px-8">
      <div className="flex items-center gap-3">
        <Link to="/" className="md:hidden">
          <BrandMark size={19} />
        </Link>
        <div className="hidden items-center gap-2.5 md:flex">
          <h1 className="text-[15px] font-medium text-[var(--text-primary)]">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <NotificationBell />
        <ToggleTheme />
        {user && (
          <Link
            to="/profile"
            className="hidden h-9 items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1.5 pr-3 text-[13px] transition-[border-color,background-color] duration-150 ease-zen hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)] md:inline-flex"
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={user.name || "User avatar"}
                className="h-6 w-6 rounded-md object-cover"
              />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent-soft)] font-mono text-[11px] font-medium text-[var(--accent-ink)]">
                {user.name?.[0]?.toUpperCase() || "U"}
              </span>
            )}
            <span className="max-w-[120px] truncate font-medium text-[var(--text-primary)]">
              {user.name}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {user.xp ?? 0} XP
            </span>
          </Link>
        )}
      </div>
    </header>
  );
}
