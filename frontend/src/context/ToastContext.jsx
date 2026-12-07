import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { SocketContext } from "./SocketContext";

export const ToastContext = createContext(null);

const TONE_META = {
  success: {
    icon: CheckCircle2,
    iconClass: "text-[var(--positive)]",
    borderClass: "border-[var(--positive)]/30",
  },
  error: {
    icon: AlertCircle,
    iconClass: "text-[var(--danger)]",
    borderClass: "border-[var(--danger)]/30",
  },
  warning: {
    icon: AlertCircle,
    iconClass: "text-[var(--warning)]",
    borderClass: "border-[var(--warning)]/30",
  },
  info: {
    icon: Info,
    iconClass: "text-[var(--accent-ink)]",
    borderClass: "border-[var(--border-hairline)]",
  },
};

export const ToastProvider = ({ children }) => {
  const socket = useContext(SocketContext);
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, tone = "info", duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, tone }]);
      const timer = setTimeout(() => dismiss(id), duration);
      timersRef.current.set(id, timer);
      return id;
    },
    [dismiss]
  );

  useEffect(() => {
    if (!socket) return;
    const onNotification = (notif) => {
      if (!notif?.message) return;
      const tone =
        notif.type === "ROOM_TASK_COMPLETED" || notif.type === "ROOM_JOINED"
          ? "success"
          : notif.type === "ROOM_MEMBER_REMOVED" || notif.type === "task_overdue"
          ? "warning"
          : "info";
      showToast({
        title: notif.metadata?.roomName || "Notification",
        message: notif.message,
        tone,
      });
    };
    socket.on("notification:new", onNotification);
    return () => socket.off("notification:new", onNotification);
  }, [socket, showToast]);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 md:bottom-5"
      >
        {toasts.map((toast) => {
          const meta = TONE_META[toast.tone] || TONE_META.info;
          const Icon = meta.icon;
          return (
            <div
              key={toast.id}
              className={`tz-enter pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-[var(--bg-surface)] p-3.5 text-[13px] ${meta.borderClass}`}
              style={{ boxShadow: "var(--shadow-float)" }}
            >
              <Icon
                size={16}
                strokeWidth={1.75}
                className={`mt-0.5 shrink-0 ${meta.iconClass}`}
              />
              <div className="min-w-0 flex-1">
                {toast.title && (
                  <div className="font-medium text-[var(--text-primary)]">
                    {toast.title}
                  </div>
                )}
                {toast.message && (
                  <div className="mt-0.5 leading-snug text-[var(--text-secondary)]">
                    {toast.message}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
