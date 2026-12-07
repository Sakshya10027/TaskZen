import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Timer,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatDate } from "../../utils/formatDate";

const STATUS_META = {
  todo: {
    label: "To do",
    icon: Circle,
    iconClass: "text-[var(--text-muted)]",
  },
  "in-progress": {
    label: "In progress",
    icon: Clock,
    iconClass: "text-[var(--warning)]",
  },
  done: {
    label: "Done",
    icon: CheckCircle2,
    iconClass: "text-[var(--positive)]",
  },
};

const PRIORITY_META = {
  high: {
    label: "High",
    rail: "bg-[var(--danger)]",
    dot: "bg-[var(--danger)]",
    text: "text-[var(--danger)]",
  },
  medium: {
    label: "Medium",
    rail: "bg-[var(--accent-ink)]",
    dot: "bg-[var(--accent-ink)]",
    text: "text-[var(--text-secondary)]",
  },
  low: {
    label: "Low",
    rail: "bg-[var(--border-strong)]",
    dot: "bg-[var(--text-muted)]",
    text: "text-[var(--text-muted)]",
  },
};

export default function TaskCard({ task, onClick }) {
  const overdue =
    task.endDate &&
    task.status !== "done" &&
    new Date(task.endDate) < new Date();
  const [timeLeft, setTimeLeft] = useState("");
  const autoStarted = useRef(false);

  const statusMeta = STATUS_META[task.status] || STATUS_META.todo;
  const StatusIcon = statusMeta.icon;
  const priorityMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
  const roomName = task.roomId?.name;

  const progressPercent = useMemo(() => {
    if (!task.startDate || !task.endDate || task.status === "done") return 0;
    const start = new Date(task.startDate).getTime();
    const end = new Date(task.endDate).getTime();
    const now = Date.now();
    if (end <= start) return 100;
    const p = ((now - start) / (end - start)) * 100;
    return Math.max(0, Math.min(100, Math.round(p)));
  }, [task.startDate, task.endDate, task.status]);

  useEffect(() => {
    const update = () => {
      const nowStarted =
        task.startDate && new Date(task.startDate) <= new Date();
      if (nowStarted && task.status === "todo") {
        if (!autoStarted.current) {
          autoStarted.current = true;
          axiosClient
            .put(`/tasks/${task._id}`, { status: "in-progress" })
            .catch(() => {
              autoStarted.current = false;
            });
        }
      }
      if (!task.endDate || task.status === "done" || !nowStarted) {
        setTimeLeft("");
        return;
      }
      const now = Date.now();
      const end = new Date(task.endDate).getTime();
      let diff = end - now;
      const sign = diff >= 0 ? 1 : -1;
      diff = Math.abs(diff);
      const d = Math.floor(diff / (24 * 60 * 60 * 1000));
      const h = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      const m = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
      const s = Math.floor((diff % (60 * 1000)) / 1000);
      let str = "";
      if (d > 0) str = `${d}d ${h}h`;
      else if (h > 0) str = `${h}h ${m}m`;
      else str = `${m}m ${s}s`;
      setTimeLeft(sign >= 0 ? `${str} left` : `${str} overdue`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [task._id, task.startDate, task.endDate, task.status]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-[var(--bg-surface)] p-4 pl-5 shadow-[var(--shadow-sm)] transition-[border-color,background-color] duration-150 ease-zen hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)] ${overdue
          ? "border-[var(--danger)]/40"
          : "border-[var(--border-hairline)]"
        }`}
    >
      <span
        aria-hidden="true"
        className={`absolute bottom-0 left-0 top-0 w-[3px] ${overdue ? "bg-[var(--danger)]" : priorityMeta.rail
          }`}
      />

      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
            <StatusIcon
              size={16}
              strokeWidth={1.5}
              className={statusMeta.iconClass}
            />
          </span>
          <h3 className="line-clamp-2 text-[15px] font-medium leading-snug text-[var(--text-primary)]">
            {task.title}
          </h3>
        </div>

        <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
          {statusMeta.label}
        </span>
      </div>

      {roomName && (
        <div className="mb-2 pl-6">
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-ink)]">
            <Layers size={11} strokeWidth={1.75} />
            <span className="max-w-[160px] truncate">{roomName}</span>
          </span>
        </div>
      )}

      {task.description && (
        <p className="mb-3 line-clamp-2 pl-6 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {task.description}
        </p>
      )}

      {task.startDate && task.endDate && task.status !== "done" && (
        <div className="mb-3 h-[3px] w-full overflow-hidden rounded-full bg-[var(--bg-raised)]">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ease-zen ${overdue ? "bg-[var(--danger)]" : "bg-[var(--accent-ink)]"
              }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${priorityMeta.text}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dot}`} />
            <span>{priorityMeta.label}</span>
          </span>
          {task.dueDate && (
            <>
              <span className="text-[var(--border-strong)]">·</span>
              <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                Due {formatDate(task.dueDate)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {timeLeft && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${overdue
                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                  : "bg-[var(--warning-soft)] text-[var(--warning)]"
                }`}
            >
              {overdue ? (
                <AlertCircle size={12} strokeWidth={1.75} />
              ) : (
                <Timer size={12} strokeWidth={1.75} />
              )}
              <span>{timeLeft}</span>
            </span>
          )}
          {task.assignedTo && (
            <span
              title={task.assignedTo.name}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] font-mono text-[11px] font-medium text-[var(--text-primary)]"
            >
              {task.assignedTo.name?.[0]?.toUpperCase() || "U"}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
