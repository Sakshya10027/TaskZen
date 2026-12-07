import { NavLink } from "react-router-dom";
import {
  BarChart3,
  KanbanSquare,
  Layers,
  LayoutDashboard,
  User,
} from "lucide-react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

const MOBILE_NAV = [
  { to: "/", label: "Tasks", icon: LayoutDashboard, end: true },
  { to: "/board", label: "Board", icon: KanbanSquare },
  { to: "/rooms", label: "Rooms", icon: Layers },
  { to: "/analytics", label: "Stats", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: User },
];

export default function Layout({ children }) {
  return (
    <div className="flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto px-4 pb-24 pt-5 md:px-8 md:py-7">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>

        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--bg-chrome)]/95 backdrop-blur-sm md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 px-1 py-1.5">
            {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[11px] font-medium transition-colors duration-150 ease-zen ${
                    isActive
                      ? "text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`
                }
              >
                <Icon size={18} strokeWidth={1.5} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
