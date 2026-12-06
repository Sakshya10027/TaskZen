import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckSquare, Plus, X } from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useTasks } from "../hooks/useTasks";
import FiltersBar from "../components/tasks/FiltersBar";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import TaskCard from "../components/tasks/TaskCard";
import Button from "../components/ui/Button";

const INITIAL_FORM = {
  title: "",
  description: "",
  priority: "medium",
  dueDate: "",
  startTime: "",
  endTime: "",
};

export default function Dashboard() {
  const { tasks, fetchTasks, loading, setTasks } = useTasks();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== "done"),
    [tasks]
  );

  const overdueCount = useMemo(
    () =>
      activeTasks.filter(
        (t) => t.endDate && new Date(t.endDate) < new Date()
      ).length,
    [activeTasks]
  );

  const handleFilterChange = (filters) => {
    fetchTasks(filters);
  };

  const createTask = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setFormError("");
    setCreating(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        priority: form.priority,
        dueDate: form.dueDate
          ? new Date(`${form.dueDate}T00:00:00`).toISOString()
          : undefined,
        startDate:
          form.dueDate && form.startTime
            ? new Date(`${form.dueDate}T${form.startTime}`).toISOString()
            : undefined,
        endDate:
          form.dueDate && form.endTime
            ? new Date(`${form.dueDate}T${form.endTime}`).toISOString()
            : undefined,
      };

      if (
        payload.startDate &&
        payload.endDate &&
        new Date(payload.endDate) <= new Date(payload.startDate)
      ) {
        setFormError("End time must be after start time");
        setCreating(false);
        return;
      }

      const { data } = await axiosClient.post("/tasks", payload);
      setTasks((prev) => {
        const exists = prev.some((t) => t._id === data._id);
        return exists
          ? prev.map((t) => (t._id === data._id ? data : t))
          : [data, ...prev];
      });
      setShowCreate(false);
      setForm(INITIAL_FORM);
    } catch (err) {
      setFormError(err.response?.data?.message || "Could not create task");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
            Active tasks
          </h2>
          <p className="mt-1.5 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
            {activeTasks.length} active
            {overdueCount > 0 ? ` · ${overdueCount} overdue` : ""}
          </p>
        </div>

        <Button
          variant={showCreate ? "secondary" : "primary"}
          size="md"
          onClick={() => {
            setFormError("");
            setShowCreate((s) => !s);
          }}
        >
          {showCreate ? (
            <>
              <X size={16} strokeWidth={1.5} />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus size={16} strokeWidth={1.5} />
              <span>New task</span>
            </>
          )}
        </Button>
      </div>

      {showCreate && (
        <form
          onSubmit={createTask}
          className="tz-surface tz-enter rounded-2xl p-5"
        >
          <div className="mb-4 flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
            <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
              Create task
            </h3>
            <span className="text-[12px] text-[var(--text-muted)]">
              Set a date and time range to enable live countdowns
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
            <div className="md:col-span-3">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Title
              </label>
              <input
                type="text"
                placeholder="Finalize Q4 roadmap notes"
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                required
                className="tz-input h-9 w-full px-3 text-[14px]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Description
              </label>
              <input
                type="text"
                placeholder="Optional context or deliverables"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                className="tz-input h-9 w-full px-3 text-[14px]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: e.target.value }))
                }
                className="tz-input h-9 w-full px-3 text-[13px]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Due date
              </label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dueDate: e.target.value }))
                }
                className="tz-input h-9 w-full px-3 font-mono text-[13px]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Start time
              </label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) =>
                  setForm((f) => ({ ...f, startTime: e.target.value }))
                }
                className="tz-input h-9 w-full px-3 font-mono text-[13px]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                End time
              </label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) =>
                  setForm((f) => ({ ...f, endTime: e.target.value }))
                }
                className="tz-input h-9 w-full px-3 font-mono text-[13px]"
              />
            </div>
          </div>

          {formError && (
            <p className="mt-3 text-[13px] text-[var(--danger)]">{formError}</p>
          )}

          <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => {
                setShowCreate(false);
                setFormError("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              size="md"
              disabled={creating || !form.title.trim()}
            >
              {creating ? "Creating..." : "Create task"}
            </Button>
          </div>
        </form>
      )}

      <FiltersBar onFilterChange={handleFilterChange} loading={loading} />

      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <LoadingSkeleton key={i} className="h-36" />
          ))}
        </div>
      )}

      {!loading && activeTasks.length === 0 && (
        <div className="tz-surface flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
            <CheckSquare size={18} strokeWidth={1.5} />
          </div>
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
            No active tasks
          </h3>
          <p className="mt-1 max-w-sm text-[13px] text-[var(--text-secondary)]">
            Create a task or adjust your filters to view matching items.
          </p>
          {!showCreate && (
            <Button
              variant="secondary"
              size="md"
              className="mt-4"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} strokeWidth={1.5} />
              <span>New task</span>
            </Button>
          )}
        </div>
      )}

      {!loading && activeTasks.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {activeTasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onClick={() => navigate(`/tasks/${task._id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
