import { CheckCircle2, Circle, Clock } from "lucide-react";
import TaskCard from "./TaskCard";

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

export default function KanbanBoard({ tasks, onTaskClick }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const Icon = col.icon;
        const colTasks = tasks.filter((t) => t.status === col.key);

        return (
          <section
            key={col.key}
            className="flex min-h-[260px] flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chrome)]/60 p-3.5"
          >
            <header className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <Icon size={16} strokeWidth={1.5} className={col.iconClass} />
                <h2 className="text-[14px] font-medium text-[var(--text-primary)]">
                  {col.title}
                </h2>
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
                colTasks.map((task) => (
                  <TaskCard
                    key={task._id}
                    task={task}
                    onClick={() => onTaskClick(task)}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
