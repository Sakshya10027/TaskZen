import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Trash2,
} from "lucide-react";
import { formatDate } from "../../utils/formatDate";

const COLUMNS = [
  {
    key: "todo",
    title: "To do",
    icon: Circle,
    iconClass: "text-[var(--text-muted)]",
  },
  {
    key: "in-progress",
    title: "In progress",
    icon: Clock,
    iconClass: "text-[var(--warning)]",
  },
  {
    key: "done",
    title: "Done",
    icon: CheckCircle2,
    iconClass: "text-[var(--positive)]",
  },
];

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

export default function RoomKanbanBoard({
  tasks,
  currentUserId,
  isOwner,
  onStatusChange,
  onOpenTask,
  onEditTask,
  onDeleteTask,
}) {
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const canChangeStatus = (task) => {
    if (isOwner) return true;
    const assignedId = task.assignedTo?._id || task.assignedTo;
    return assignedId?.toString() === currentUserId?.toString();
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const ColIcon = col.icon;
        const colTasks = tasks.filter((t) => t.status === col.key);
        const isDropTarget = dragOverCol === col.key;

        return (
          <section
            key={col.key}
            onDragOver={(e) => {
              if (!draggingId) return;
              e.preventDefault();
              setDragOverCol(col.key);
            }}
            onDragLeave={() => {
              if (dragOverCol === col.key) setDragOverCol(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverCol(null);
              const taskId = e.dataTransfer.getData("text/plain") || draggingId;
              setDraggingId(null);
              if (!taskId) return;
              const task = tasks.find((t) => t._id === taskId);
              if (task && task.status !== col.key && canChangeStatus(task)) {
                onStatusChange?.(task, col.key);
              }
            }}
            className={`flex min-h-[280px] flex-col rounded-2xl border p-3.5 transition-colors duration-150 ${
              isDropTarget
                ? "border-[var(--accent-ink)] bg-[var(--accent-soft)]/30"
                : "border-[var(--border-hairline)] bg-[var(--bg-chrome)]/60"
            }`}
          >
            <header className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <ColIcon size={16} strokeWidth={1.5} className={col.iconClass} />
                <h3 className="text-[14px] font-medium text-[var(--text-primary)]">
                  {col.title}
                </h3>
              </div>
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                {colTasks.length}
              </span>
            </header>

            <div className="flex flex-1 flex-col gap-2.5">
              {colTasks.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-8 text-center">
                  <span className="text-[13px] text-[var(--text-muted)]">
                    No tasks in {col.title.toLowerCase()}
                  </span>
                </div>
              ) : (
                colTasks.map((task) => {
                  const pMeta =
                    PRIORITY_META[task.priority] || PRIORITY_META.medium;
                  const overdue =
                    task.endDate &&
                    task.status !== "done" &&
                    new Date(task.endDate) < new Date();
                  const statusEditable = canChangeStatus(task);

                  return (
                    <article
                      key={task._id}
                      draggable={statusEditable}
                      onDragStart={(e) => {
                        setDraggingId(task._id);
                        e.dataTransfer.setData("text/plain", task._id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverCol(null);
                      }}
                      className={`relative flex flex-col overflow-hidden rounded-xl border bg-[var(--bg-surface)] p-4 pl-5 shadow-[var(--shadow-sm)] transition-[border-color] duration-150 hover:border-[var(--border-strong)] ${
                        overdue
                          ? "border-[var(--danger)]/40"
                          : "border-[var(--border-hairline)]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute bottom-0 left-0 top-0 w-[3px] ${
                          overdue ? "bg-[var(--danger)]" : pMeta.rail
                        }`}
                      />

                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenTask?.(task)}
                          className="text-left text-[15px] font-medium leading-snug text-[var(--text-primary)] hover:text-[var(--accent-ink)] focus-visible:outline-none"
                        >
                          {task.title}
                        </button>

                        {isOwner && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label="Edit task"
                              onClick={() => onEditTask?.(task)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                            >
                              <Pencil size={13} strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete task"
                              onClick={() => onDeleteTask?.(task)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                            >
                              <Trash2 size={13} strokeWidth={1.5} />
                            </button>
                          </div>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${pMeta.text}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${pMeta.dot}`}
                            />
                            <span>{pMeta.label}</span>
                          </span>
                          {task.dueDate && (
                            <>
                              <span className="text-[var(--border-strong)]">
                                ·
                              </span>
                              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                {formatDate(task.dueDate)}
                              </span>
                            </>
                          )}
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--danger-soft)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--danger)]">
                              <AlertCircle size={11} strokeWidth={1.75} />
                              <span>Overdue</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {task.assignedTo ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                              <span className="font-mono text-[10px] text-[var(--accent-ink)]">
                                {task.assignedTo.name?.[0]?.toUpperCase() || "U"}
                              </span>
                              <span className="max-w-[96px] truncate">
                                {task.assignedTo.name}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              Unassigned
                            </span>
                          )}
                        </div>
                      </div>

                      {statusEditable && (
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor={`status-${task._id}`}
                            className="text-[11px] text-[var(--text-muted)]"
                          >
                            Status
                          </label>
                          <select
                            id={`status-${task._id}`}
                            value={task.status}
                            onChange={(e) =>
                              onStatusChange?.(task, e.target.value)
                            }
                            className="tz-input h-7 px-2 text-[12px]"
                          >
                            <option value="todo">To do</option>
                            <option value="in-progress">In progress</option>
                            <option value="done">Done</option>
                          </select>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
