import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "../ui/Button";

const emptyForm = (defaultAssignee = "") => ({
  title: "",
  description: "",
  assignedTo: defaultAssignee,
  priority: "medium",
  status: "todo",
  dueDate: "",
  startTime: "",
  endTime: "",
});

export default function RoomTaskModal({
  open,
  members = [],
  initialTask = null,
  saving = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(emptyForm(members[0]?.userId || ""));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (initialTask) {
      const assignedId =
        initialTask.assignedTo?._id ||
        initialTask.assignedTo ||
        members[0]?.userId ||
        "";
      setForm({
        title: initialTask.title || "",
        description: initialTask.description || "",
        assignedTo: assignedId,
        priority: initialTask.priority || "medium",
        status: initialTask.status || "todo",
        dueDate: initialTask.dueDate
          ? new Date(initialTask.dueDate).toISOString().slice(0, 10)
          : "",
        startTime: initialTask.startDate
          ? new Date(initialTask.startDate).toISOString().slice(11, 16)
          : "",
        endTime: initialTask.endDate
          ? new Date(initialTask.endDate).toISOString().slice(11, 16)
          : "",
      });
    } else {
      setForm(emptyForm(members[0]?.userId || ""));
    }
  }, [open, initialTask, members]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !saving) onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Task title is required");
      return;
    }
    if (!form.assignedTo) {
      setError("Please select a room member");
      return;
    }
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      assignedTo: form.assignedTo,
      priority: form.priority,
      status: form.status,
      dueDate: form.dueDate
        ? new Date(`${form.dueDate}T00:00:00`).toISOString()
        : null,
      startDate:
        form.dueDate && form.startTime
          ? new Date(`${form.dueDate}T${form.startTime}`).toISOString()
          : null,
      endDate:
        form.dueDate && form.endTime
          ? new Date(`${form.dueDate}T${form.endTime}`).toISOString()
          : null,
    };

    if (
      payload.startDate &&
      payload.endDate &&
      new Date(payload.endDate) <= new Date(payload.startDate)
    ) {
      setError("End time must be after start time");
      return;
    }

    setError("");
    const resultError = await onSubmit(payload);
    if (resultError) setError(resultError);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={() => !saving && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="tz-enter w-full max-w-xl rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <h3 className="text-[17px] font-medium text-[var(--text-primary)]">
            {initialTask ? "Edit room task" : "Assign room task"}
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={15} strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
              Task title
            </label>
            <input
              type="text"
              placeholder="Prepare release checklist"
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              required
              className="tz-input h-9 w-full px-3 text-[14px]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Deliverables, context, or acceptance criteria"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="tz-input w-full px-3 py-2 text-[14px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Assign to
              </label>
              <select
                value={form.assignedTo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, assignedTo: e.target.value }))
                }
                required
                className="tz-input h-9 w-full px-3 text-[13px]"
              >
                <option value="">Select member</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name} ({m.role === "OWNER" ? "Owner" : "Member"})
                  </option>
                ))}
              </select>
            </div>

            <div>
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
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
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
                Due time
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

          {initialTask && (
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value }))
                }
                className="tz-input h-9 w-full px-3 text-[13px]"
              >
                <option value="todo">To do</option>
                <option value="in-progress">In progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
            <Button
              type="button"
              variant="ghost"
              size="md"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="md" disabled={saving}>
              {saving
                ? "Saving..."
                : initialTask
                ? "Save changes"
                : "Assign task"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
