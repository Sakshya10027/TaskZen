import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTasks } from "../hooks/useTasks";
import KanbanBoard from "../components/tasks/KanbanBoard";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";

export default function TaskBoard() {
  const { tasks, loading } = useTasks();
  const navigate = useNavigate();

  const counts = useMemo(() => {
    const todo = tasks.filter((t) => t.status === "todo").length;
    const progress = tasks.filter((t) => t.status === "in-progress").length;
    const done = tasks.filter((t) => t.status === "done").length;
    return { todo, progress, done };
  }, [tasks]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
          Kanban board
        </h2>
        <p className="mt-1.5 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
          {counts.todo} to do · {counts.progress} in progress · {counts.done} done
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <LoadingSkeleton className="h-72 rounded-2xl" />
          <LoadingSkeleton className="h-72 rounded-2xl" />
          <LoadingSkeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <KanbanBoard
          tasks={tasks}
          onTaskClick={(task) => navigate(`/tasks/${task._id}`)}
        />
      )}
    </div>
  );
}
