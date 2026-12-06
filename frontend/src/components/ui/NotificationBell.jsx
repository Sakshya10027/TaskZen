import { useContext, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { SocketContext } from "../../context/SocketContext";
import LoadingSkeleton from "./LoadingSkeleton";

export default function NotificationBell() {
  const socket = useContext(SocketContext);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef(null);

  const playBeep = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.1, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
      o.start();
      o.stop(ctx.currentTime + 0.2);
    } catch {}
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const { data } = await axiosClient.get("/notifications");
      setNotifications(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      playBeep();
    };
    socket.on("notification:new", onNew);
    return () => socket.off("notification:new", onNew);
  }, [socket]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = async () => {
    await axiosClient.post("/notifications/read");
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next && unreadCount) markRead();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-[background-color,border-color,color] duration-150 ease-zen hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]"
      >
        <Bell size={16} strokeWidth={1.5} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--danger)] px-1 font-mono text-[10px] font-medium tabular-nums text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="tz-enter absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
          style={{ boxShadow: "var(--shadow-float)" }}
        >
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-medium text-[var(--text-primary)]">
                Notifications
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {unreadCount ? `${unreadCount} unread` : "Caught up"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              aria-label="Close notifications"
            >
              <X size={15} strokeWidth={1.5} />
            </button>
          </div>

          <div className="scrollbar-thin max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
            {loading && (
              <>
                <LoadingSkeleton className="h-12" />
                <LoadingSkeleton className="h-12" />
              </>
            )}
            {!loading && notifications.length === 0 && (
              <div className="flex flex-col items-center gap-1.5 py-6 text-center">
                <CheckCheck
                  size={18}
                  strokeWidth={1.5}
                  className="text-[var(--text-muted)]"
                />
                <p className="text-[13px] text-[var(--text-secondary)]">
                  No notifications yet
                </p>
              </div>
            )}
            {!loading &&
              notifications.map((n) => (
                <div
                  key={n._id}
                  className={`rounded-lg border px-3 py-2 text-[13px] transition-colors duration-150 ${
                    n.read
                      ? "border-transparent bg-[var(--bg-raised)]/60 text-[var(--text-secondary)]"
                      : "border-[var(--border-hairline)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  }`}
                >
                  <div className="leading-snug">{n.message}</div>
                  <div className="mt-1 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
