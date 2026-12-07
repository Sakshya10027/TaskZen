import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Layers,
  MessageSquare,
  Pencil,
  Send,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import Button from "../components/ui/Button";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useTasks } from "../hooks/useTasks";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";

export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setTasks } = useTasks();
  const { user, refreshMe } = useAuth();
  const { showToast } = useToast();

  const currentUserId = user?.id || user?._id;

  const [timeLeft, setTimeLeft] = useState("");
  const [task, setTask] = useState(null);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    status: "todo",
    priority: "medium",
    dueDate: "",
    startTime: "",
    endTime: "",
  });
  const [saving, setSaving] = useState(false);

  const fetchTask = async () => {
    try {
      const { data } = await axiosClient.get(`/tasks/${id}`);
      setTask(data);
      setEditForm({
        title: data.title || "",
        description: data.description || "",
        status: data.status || "todo",
        priority: data.priority || "medium",
        dueDate: data.dueDate
          ? new Date(data.dueDate).toISOString().slice(0, 10)
          : "",
        startTime: data.startDate
          ? new Date(data.startDate).toISOString().slice(11, 16)
          : "",
        endTime: data.endDate
          ? new Date(data.endDate).toISOString().slice(11, 16)
          : "",
      });
    } catch {
      setTask(null);
    } finally {
      setLoading(false);
    }
  };

  const isRoomTask = Boolean(task?.roomId);
  const canEditAll = useMemo(() => {
    if (!task) return false;
    if (!task.roomId) return true;
    const ownerId = task.roomId?.owner?._id || task.roomId?.owner;
    const creatorId = task.createdBy?._id || task.createdBy;
    return (
      ownerId?.toString() === currentUserId?.toString() ||
      creatorId?.toString() === currentUserId?.toString()
    );
  }, [task, currentUserId]);

  const addComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    const { data } = await axiosClient.post(`/tasks/${id}/comments`, {
      text: comment,
    });
    setTask(data);
    setComment("");
  };

  const saveUpdates = async (e) => {
    e.preventDefault();
    setEditError("");
    setSaving(true);
    try {
      const updates = {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        status: editForm.status,
        priority: editForm.priority,
        dueDate: editForm.dueDate
          ? new Date(`${editForm.dueDate}T00:00:00`).toISOString()
          : null,
        startDate:
          editForm.dueDate && editForm.startTime
            ? new Date(
              `${editForm.dueDate}T${editForm.startTime}`
            ).toISOString()
            : null,
        endDate:
          editForm.dueDate && editForm.endTime
            ? new Date(`${editForm.dueDate}T${editForm.endTime}`).toISOString()
            : null,
      };
      if (
        updates.startDate &&
        updates.endDate &&
        new Date(updates.endDate) <= new Date(updates.startDate)
      ) {
        setEditError("End time must be after start time");
        setSaving(false);
        return;
      }
      const { data } = await axiosClient.put(`/tasks/${id}`, updates);
      setTask(data);
      setTasks((prev) => prev.map((t) => (t._id === data._id ? data : t)));
      setEditing(false);
    } catch (err) {
      setEditError(err.response?.data?.message || "Could not save changes");
    } finally {
      setSaving(false);
    }
  };

  const updateStatusOnly = async (nextStatus) => {
    try {
      const { data } = await axiosClient.put(`/tasks/${id}`, {
        status: nextStatus,
      });
      setTask(data);
      setTasks((prev) => prev.map((t) => (t._id === data._id ? data : t)));
      if (nextStatus === "done") {
        await refreshMe();
      }
      showToast({
        title: "Status updated",
        message: `Task marked ${nextStatus.replace("-", " ")}.`,
        tone: "success",
      });
    } catch (err) {
      showToast({
        title: "Update failed",
        message: err.response?.data?.message || "Could not update status.",
        tone: "error",
      });
    }
  };

  const deleteTask = async () => {
    setDeleting(true);
    try {
      await axiosClient.delete(`/tasks/${id}`);
      setTasks((prev) => prev.filter((t) => t._id !== id));
      navigate(task?.roomId?._id ? `/rooms/${task.roomId._id}` : "/");
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const finishTask = async () => {
    const { data } = await axiosClient.put(`/tasks/${id}`, { status: "done" });
    setTask(data);
    setTasks((prev) => prev.map((t) => (t._id === data._id ? data : t)));
    await refreshMe();
  };

  useEffect(() => {
    fetchTask();
  }, [id]);

  useEffect(() => {
    const update = () => {
      if (!task?.endDate || task?.status === "done") {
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
      setTimeLeft(sign >= 0 ? `Time left ${str}` : `Overdue by ${str}`);
    };
    update();
    const timerId = setInterval(update, 1000);
    return () => clearInterval(timerId);
  }, [task?.endDate, task?.status]);

  const overdue =
    task?.endDate &&
    task?.status !== "done" &&
    new Date(task.endDate) < new Date();

  const progressPercent = useMemo(() => {
    if (!task?.startDate || !task?.endDate || task?.status === "done") return 0;
    const start = new Date(task.startDate).getTime();
    const end = new Date(task.endDate).getTime();
    const now = Date.now();
    if (end <= start) return 100;
    return Math.max(
      0,
      Math.min(100, Math.round(((now - start) / (end - start)) * 100))
    );
  }, [task?.startDate, task?.endDate, task?.status]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <LoadingSkeleton className="h-10 w-32" />
        <LoadingSkeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="tz-surface mx-auto max-w-xl rounded-2xl p-8 text-center">
        <h2 className="text-[18px] font-medium text-[var(--text-primary)]">
          Task not found
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          It may have been deleted or you do not have permission to view it.
        </p>
        <Button
          variant="secondary"
          size="md"
          className="mt-4"
          onClick={() => navigate("/")}
        >
          Back to tasks
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} strokeWidth={1.5} />
          <span>Back</span>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {isRoomTask && !canEditAll && (
            <select
              aria-label="Update task status"
              value={task.status}
              onChange={(e) => updateStatusOnly(e.target.value)}
              className="tz-input h-8 px-2.5 text-[13px]"
            >
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          )}
          {task.status !== "done" && (
            <Button variant="positive" size="sm" onClick={finishTask}>
              <Check size={15} strokeWidth={1.75} />
              <span>Finish task</span>
            </Button>
          )}
          {canEditAll && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditError("");
                  setEditing((e) => !e);
                }}
              >
                {editing ? (
                  <>
                    <X size={15} strokeWidth={1.5} />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Pencil size={15} strokeWidth={1.5} />
                    <span>Edit</span>
                  </>
                )}
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 size={15} strokeWidth={1.5} />
                <span>Delete</span>
              </Button>
            </>
          )}
        </div>
      </div>

      <section className="tz-surface rounded-2xl p-6">
        {isRoomTask && task.roomId?.name && (
          <div className="mb-3">
            <Link
              to={`/rooms/${task.roomId._id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-[12px] font-medium text-[var(--accent-ink)] hover:underline"
            >
              <Layers size={13} strokeWidth={1.75} />
              <span>Room · {task.roomId.name}</span>
            </Link>
          </div>
        )}

        {!editing ? (
          <>
            <h2 className="text-[24px] font-medium leading-tight tracking-[-0.01em] text-[var(--text-primary)]">
              {task.title}
            </h2>
            {task.description && (
              <p className="mt-2.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {task.description}
              </p>
            )}
          </>
        ) : (
          <form onSubmit={saveUpdates} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Title
                </label>
                <input
                  type="text"
                  placeholder="Task title"
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, title: e.target.value }))
                  }
                  required
                  className="tz-input h-9 w-full px-3 text-[14px]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Task details"
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="tz-input w-full px-3 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Status
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, status: e.target.value }))
                  }
                  className="tz-input h-9 w-full px-3 text-[13px]"
                >
                  <option value="todo">To do</option>
                  <option value="in-progress">In progress</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Priority
                </label>
                <select
                  value={editForm.priority}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, priority: e.target.value }))
                  }
                  className="tz-input h-9 w-full px-3 text-[13px]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Due date
                </label>
                <input
                  type="date"
                  value={editForm.dueDate}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, dueDate: e.target.value }))
                  }
                  className="tz-input h-9 w-full px-3 font-mono text-[13px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Start time
                  </label>
                  <input
                    type="time"
                    value={editForm.startTime}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, startTime: e.target.value }))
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
                    value={editForm.endTime}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, endTime: e.target.value }))
                    }
                    className="tz-input h-9 w-full px-3 font-mono text-[13px]"
                  />
                </div>
              </div>
            </div>

            {editError && (
              <p className="text-[13px] text-[var(--danger)]">{editError}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="submit"
                variant="accent"
                size="md"
                disabled={saving || !editForm.title.trim()}
              >
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        )}

        {timeLeft && (
          <div
            className={`mt-5 rounded-xl border p-4 ${overdue
                ? "border-[var(--danger)]/30 bg-[var(--danger-soft)]"
                : "border-[var(--warning)]/30 bg-[var(--warning-soft)]"
              }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {overdue ? (
                  <AlertCircle
                    size={18}
                    strokeWidth={1.75}
                    className="text-[var(--danger)]"
                  />
                ) : (
                  <Timer
                    size={18}
                    strokeWidth={1.75}
                    className="text-[var(--warning)]"
                  />
                )}
                <span
                  className={`font-mono text-[20px] font-medium tabular-nums ${overdue ? "text-[var(--danger)]" : "text-[var(--warning)]"
                    }`}
                >
                  {timeLeft}
                </span>
              </div>
              {task.startDate && task.endDate && (
                <span className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                  {progressPercent}% elapsed
                </span>
              )}
            </div>
            {task.startDate && task.endDate && (
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]/70">
                <div
                  className={`h-full rounded-full ${overdue ? "bg-[var(--danger)]" : "bg-[var(--warning)]"
                    }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}
          </div>
        )}

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border-hairline)] pt-5 sm:grid-cols-3">
          <div>
            <dt className="text-[12px] text-[var(--text-muted)]">Status</dt>
            <dd className="mt-1 text-[14px] font-medium capitalize text-[var(--text-primary)]">
              {task.status.replace("-", " ")}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--text-muted)]">Priority</dt>
            <dd className="mt-1 text-[14px] font-medium capitalize text-[var(--text-primary)]">
              {task.priority}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--text-muted)]">
              Assigned to
            </dt>
            <dd className="mt-1 text-[14px] font-medium text-[var(--text-primary)]">
              {task.assignedTo?.name || "Unassigned"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--text-muted)]">Due date</dt>
            <dd className="mt-1 font-mono text-[13px] tabular-nums text-[var(--text-primary)]">
              {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--text-muted)]">Start time</dt>
            <dd className="mt-1 font-mono text-[13px] tabular-nums text-[var(--text-primary)]">
              {task.startDate
                ? new Date(task.startDate).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--text-muted)]">End time</dt>
            <dd className="mt-1 font-mono text-[13px] tabular-nums text-[var(--text-primary)]">
              {task.endDate
                ? new Date(task.endDate).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
                : "—"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="tz-surface rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquare
            size={16}
            strokeWidth={1.5}
            className="text-[var(--text-muted)]"
          />
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
            Comments
          </h3>
          <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
            {task.comments?.length ?? 0}
          </span>
        </div>

        <div className="mb-4 space-y-2.5">
          {task.comments?.length === 0 && (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-6 text-center text-[13px] text-[var(--text-muted)]">
              No comments yet
            </div>
          )}
          {task.comments?.map((c) => (
            <div
              key={c._id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[var(--text-primary)]">
                  {c.author?.name || "User"}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  {new Date(c.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {c.text}
              </p>
            </div>
          ))}
        </div>

        <form onSubmit={addComment} className="flex gap-2">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add a comment"
            className="tz-input h-9 flex-1 px-3 text-[13px]"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={!comment.trim()}
          >
            <Send size={14} strokeWidth={1.5} />
            <span>Send</span>
          </Button>
        </form>
      </section>

      <ConfirmDialog
        open={confirmDeleteOpen}
        loading={deleting}
        title="Delete task?"
        description={`Delete "${task.title}"? This action cannot be undone.`}
        confirmLabel="Delete task"
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={deleteTask}
      />
    </div>
  );
}
