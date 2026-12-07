import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BarChart2,
  Check,
  Copy,
  KanbanSquare,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { roomsApi } from "../api/roomsApi";
import { useAuth } from "../hooks/useAuth";
import { useRooms } from "../hooks/useRooms";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { SocketContext } from "../context/SocketContext";
import Button from "../components/ui/Button";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import RoomIcon, { ROOM_ICON_OPTIONS } from "../components/rooms/RoomIcon";
import RoomKanbanBoard from "../components/rooms/RoomKanbanBoard";
import RoomTaskModal from "../components/rooms/RoomTaskModal";
import { formatDate } from "../utils/formatDate";

export default function RoomDetail() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user, refreshMe } = useAuth();
  const { fetchRooms } = useRooms();
  const { fetchTasks: refreshPersonalTasks } = useTasks();
  const { showToast } = useToast();
  const socket = useContext(SocketContext);

  const currentUserId = user?.id || user?._id;

  const [room, setRoom] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [memberFilter, setMemberFilter] = useState("");

  // Modals & dialogs
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskSaving, setTaskSaving] = useState(false);

  const [confirmState, setConfirmState] = useState({
    open: false,
    type: null,
    target: null,
    loading: false,
  });

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    name: "",
    description: "",
    icon: "layers",
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadRoomData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [{ data: roomData }, { data: taskRes }] = await Promise.all([
        roomsApi.get(roomId),
        roomsApi.listTasks(roomId),
      ]);
      setRoom(roomData);
      setTasks(taskRes.tasks || []);
      setSettingsForm({
        name: roomData.name || "",
        description: roomData.description || "",
        icon: roomData.icon || "layers",
      });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load room");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    loadRoomData();
  }, [loadRoomData]);

  useEffect(() => {
    if (!socket || !roomId) return;
    socket.emit("room:join", roomId);

    const onRoomUpdated = (payload) => {
      if (payload.roomId !== roomId) return;
      setRoom((prev) => (prev ? { ...prev, ...payload } : prev));
    };

    const onMemberChange = (payload) => {
      if (payload.roomId !== roomId) return;
      if (payload.userId && payload.userId === currentUserId) {
        showToast({
          title: "Removed from room",
          message: "You no longer have access to this room.",
          tone: "warning",
        });
        fetchRooms();
        navigate("/rooms");
        return;
      }
      loadRoomData();
    };

    const onRoomDeleted = (payload) => {
      if (payload.roomId !== roomId) return;
      showToast({
        title: "Room deleted",
        message: `"${payload.name || "This room"}" was deleted by its owner.`,
        tone: "warning",
      });
      fetchRooms();
      refreshPersonalTasks();
      navigate("/rooms");
    };

    const onTaskCreated = ({ roomId: rId, task }) => {
      if (rId !== roomId || !task) return;
      setTasks((prev) =>
        prev.some((t) => t._id === task._id) ? prev : [task, ...prev]
      );
      loadRoomData();
    };

    const onTaskUpdated = ({ roomId: rId, task }) => {
      if (rId !== roomId || !task) return;
      setTasks((prev) => {
        const exists = prev.some((t) => t._id === task._id);
        return exists
          ? prev.map((t) => (t._id === task._id ? task : t))
          : [task, ...prev];
      });
      roomsApi.get(roomId).then(({ data }) => setRoom(data)).catch(() => {});
    };

    const onTaskDeleted = ({ roomId: rId, taskId }) => {
      if (rId !== roomId) return;
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      roomsApi.get(roomId).then(({ data }) => setRoom(data)).catch(() => {});
    };

    socket.on("room:updated", onRoomUpdated);
    socket.on("room:member_joined", onMemberChange);
    socket.on("room:member_removed", onMemberChange);
    socket.on("room:deleted", onRoomDeleted);
    socket.on("room:task_created", onTaskCreated);
    socket.on("room:task_updated", onTaskUpdated);
    socket.on("room:task_deleted", onTaskDeleted);

    return () => {
      socket.emit("room:leave", roomId);
      socket.off("room:updated", onRoomUpdated);
      socket.off("room:member_joined", onMemberChange);
      socket.off("room:member_removed", onMemberChange);
      socket.off("room:deleted", onRoomDeleted);
      socket.off("room:task_created", onTaskCreated);
      socket.off("room:task_updated", onTaskUpdated);
      socket.off("room:task_deleted", onTaskDeleted);
    };
  }, [
    socket,
    roomId,
    currentUserId,
    loadRoomData,
    fetchRooms,
    refreshPersonalTasks,
    navigate,
    showToast,
  ]);

  const isOwner = Boolean(room?.isOwner);

  const myTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const assignedId = t.assignedTo?._id || t.assignedTo;
        return assignedId?.toString() === currentUserId?.toString();
      }),
    [tasks, currentUserId]
  );

  const visibleBoardTasks = useMemo(() => {
    if (!memberFilter) return tasks;
    return tasks.filter((t) => {
      const assignedId = t.assignedTo?._id || t.assignedTo;
      return assignedId?.toString() === memberFilter;
    });
  }, [tasks, memberFilter]);

  const summaryStats = useMemo(() => {
    const source = isOwner ? tasks : myTasks;
    const total = room?.stats?.totalTasks ?? source.length;
    const todo = isOwner
      ? tasks.filter((t) => t.status === "todo").length
      : myTasks.filter((t) => t.status === "todo").length;
    const inProgress = isOwner
      ? tasks.filter((t) => t.status === "in-progress").length
      : myTasks.filter((t) => t.status === "in-progress").length;
    const completed = isOwner
      ? tasks.filter((t) => t.status === "done").length
      : myTasks.filter((t) => t.status === "done").length;
    const overdue = source.filter(
      (t) => t.endDate && t.status !== "done" && new Date(t.endDate) < new Date()
    ).length;

    return {
      total: isOwner ? total : myTasks.length,
      roomTotal: room?.stats?.totalTasks ?? total,
      todo,
      inProgress,
      completed,
      overdue,
    };
  }, [isOwner, tasks, myTasks, room?.stats]);

  const tabs = useMemo(() => {
    const base = [{ key: "overview", label: "Overview", icon: BarChart2 }];
    if (isOwner) {
      base.push({ key: "all-tasks", label: "All tasks", icon: KanbanSquare });
    }
    base.push({
      key: "my-tasks",
      label: "My assigned tasks",
      icon: KanbanSquare,
    });
    base.push({ key: "members", label: "Members", icon: Users });
    if (isOwner) {
      base.push({ key: "settings", label: "Settings", icon: Settings });
    }
    return base;
  }, [isOwner]);

  const handleCopyInvite = async () => {
    if (!room?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(room.inviteCode);
      setCopiedCode(true);
      showToast({
        title: "Invitation code copied",
        message: room.inviteCode,
        tone: "info",
      });
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast({
        title: "Copy failed",
        message: "Copy the code manually.",
        tone: "error",
      });
    }
  };

  const handleRegenerateCode = async () => {
    setInviteBusy(true);
    try {
      const { data } = await roomsApi.regenerateCode(roomId);
      setRoom((prev) =>
        prev ? { ...prev, inviteCode: data.inviteCode } : prev
      );
      showToast({
        title: "Code regenerated",
        message: "Previous invitation code is now invalid.",
        tone: "success",
      });
    } catch (err) {
      showToast({
        title: "Could not regenerate code",
        message: err.response?.data?.message || "Try again.",
        tone: "error",
      });
    } finally {
      setInviteBusy(false);
    }
  };

  const handleToggleInviteActive = async () => {
    setInviteBusy(true);
    try {
      const { data } = await roomsApi.updateInviteSettings(roomId, {
        inviteCodeActive: !room.inviteCodeActive,
      });
      setRoom((prev) =>
        prev ? { ...prev, inviteCodeActive: data.inviteCodeActive } : prev
      );
      showToast({
        title: data.inviteCodeActive
          ? "Invitations enabled"
          : "Invitations paused",
        message: data.inviteCodeActive
          ? "Members can join using the code."
          : "New joins via code are disabled.",
        tone: "info",
      });
    } catch (err) {
      showToast({
        title: "Update failed",
        message: err.response?.data?.message || "Try again.",
        tone: "error",
      });
    } finally {
      setInviteBusy(false);
    }
  };

  const handleTaskSubmit = async (payload) => {
    setTaskSaving(true);
    try {
      if (editingTask) {
        const { data } = await roomsApi.updateTask(
          roomId,
          editingTask._id,
          payload
        );
        setTasks((prev) => prev.map((t) => (t._id === data._id ? data : t)));
        showToast({
          title: "Task updated",
          message: `"${data.title}" saved.`,
          tone: "success",
        });
      } else {
        const { data } = await roomsApi.createTask(roomId, payload);
        setTasks((prev) =>
          prev.some((t) => t._id === data._id) ? prev : [data, ...prev]
        );
        showToast({
          title: "Task assigned",
          message: `"${data.title}" assigned to ${
            data.assignedTo?.name || "member"
          }.`,
          tone: "success",
        });
      }
      setTaskModalOpen(false);
      setEditingTask(null);
      await Promise.all([
        roomsApi.get(roomId).then(({ data }) => setRoom(data)),
        refreshPersonalTasks(),
        fetchRooms(),
      ]);
      return null;
    } catch (err) {
      return (
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.msg ||
        "Could not save task"
      );
    } finally {
      setTaskSaving(false);
    }
  };

  const handleStatusChange = async (task, nextStatus) => {
    const previousStatus = task.status;
    setTasks((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, status: nextStatus } : t))
    );
    try {
      const { data } = await roomsApi.updateTask(roomId, task._id, {
        status: nextStatus,
      });
      setTasks((prev) => prev.map((t) => (t._id === data._id ? data : t)));
      if (nextStatus === "done" && previousStatus !== "done") {
        await refreshMe();
        showToast({
          title: "Task completed",
          message: `"${data.title}" marked done.`,
          tone: "success",
        });
      }
      await Promise.all([
        roomsApi.get(roomId).then(({ data: r }) => setRoom(r)),
        refreshPersonalTasks(),
        fetchRooms(),
      ]);
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) =>
          t._id === task._id ? { ...t, status: previousStatus } : t
        )
      );
      showToast({
        title: "Status update failed",
        message: err.response?.data?.message || "Permission denied.",
        tone: "error",
      });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settingsForm.name.trim()) return;
    setSavingSettings(true);
    try {
      const { data } = await roomsApi.update(roomId, {
        name: settingsForm.name.trim(),
        description: settingsForm.description.trim(),
        icon: settingsForm.icon,
      });
      setRoom((prev) => (prev ? { ...prev, ...data } : prev));
      fetchRooms();
      showToast({
        title: "Room updated",
        message: "Room settings have been saved.",
        tone: "success",
      });
    } catch (err) {
      showToast({
        title: "Could not save settings",
        message: err.response?.data?.message || "Try again.",
        tone: "error",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConfirmAction = async () => {
    setConfirmState((s) => ({ ...s, loading: true }));
    try {
      if (confirmState.type === "delete-task" && confirmState.target) {
        await roomsApi.deleteTask(roomId, confirmState.target._id);
        setTasks((prev) =>
          prev.filter((t) => t._id !== confirmState.target._id)
        );
        await Promise.all([
          roomsApi.get(roomId).then(({ data }) => setRoom(data)),
          refreshPersonalTasks(),
          fetchRooms(),
        ]);
        showToast({
          title: "Task deleted",
          message: `"${confirmState.target.title}" removed.`,
          tone: "info",
        });
      } else if (
        confirmState.type === "remove-member" &&
        confirmState.target
      ) {
        await roomsApi.removeMember(roomId, confirmState.target.userId);
        await loadRoomData();
        fetchRooms();
        showToast({
          title: "Member removed",
          message: `${confirmState.target.name} was removed from the room.`,
          tone: "info",
        });
      } else if (confirmState.type === "leave-room") {
        await roomsApi.leave(roomId);
        await Promise.all([fetchRooms(), refreshPersonalTasks()]);
        showToast({
          title: "Left room",
          message: `You left "${room.name}".`,
          tone: "info",
        });
        navigate("/rooms");
      } else if (confirmState.type === "delete-room") {
        await roomsApi.remove(roomId);
        await Promise.all([fetchRooms(), refreshPersonalTasks()]);
        showToast({
          title: "Room deleted",
          message: `"${room.name}" and its tasks were removed.`,
          tone: "info",
        });
        navigate("/rooms");
      }
      setConfirmState({ open: false, type: null, target: null, loading: false });
    } catch (err) {
      showToast({
        title: "Action failed",
        message: err.response?.data?.message || "Try again.",
        tone: "error",
      });
      setConfirmState((s) => ({ ...s, loading: false }));
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <LoadingSkeleton className="h-28 rounded-2xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
        </div>
        <LoadingSkeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="tz-surface mx-auto max-w-xl rounded-2xl p-8 text-center">
        <h2 className="text-[18px] font-medium text-[var(--text-primary)]">
          Unable to open room
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          {error || "Room not found or access denied."}
        </p>
        <Link to="/rooms">
          <Button variant="secondary" size="md" className="mt-4">
            Back to rooms
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link to="/rooms">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={15} strokeWidth={1.5} />
            <span>All rooms</span>
          </Button>
        </Link>
      </div>

      {/* Room Header */}
      <section className="tz-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--accent-ink)]">
              <RoomIcon name={room.icon} size={22} strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[24px] font-medium leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
                  {room.name}
                </h2>
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
                    isOwner
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)]"
                  }`}
                >
                  {isOwner ? "Owner" : "Member"}
                </span>
              </div>
              {room.description && (
                <p className="mt-1 max-w-2xl text-[14px] text-[var(--text-secondary)]">
                  {room.description}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                <span>
                  {room.memberCount}{" "}
                  {room.memberCount === 1 ? "member" : "members"}
                </span>
                <span>·</span>
                <span>Owner {room.owner?.name}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner ? (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setInviteOpen(true)}
                >
                  <KeyRound size={15} strokeWidth={1.5} />
                  <span>Invite members</span>
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setEditingTask(null);
                    setTaskModalOpen(true);
                  }}
                >
                  <Plus size={16} strokeWidth={1.5} />
                  <span>Assign task</span>
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="md"
                onClick={() =>
                  setConfirmState({
                    open: true,
                    type: "leave-room",
                    target: room,
                    loading: false,
                  })
                }
              >
                <LogOut size={15} strokeWidth={1.5} />
                <span>Leave room</span>
              </Button>
            )}
          </div>
        </div>

        {/* Room Navigation Tabs */}
        <nav
          aria-label="Room sections"
          className="mt-6 flex flex-wrap gap-1.5 border-t border-[var(--border-hairline)] pt-4"
        >
          {tabs.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150 ease-zen ${
                  active
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon size={15} strokeWidth={1.5} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </section>

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <div className="tz-surface rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-muted)]">
                {isOwner ? "Total tasks" : "My room tasks"}
              </div>
              <div className="mt-2 font-mono text-[26px] font-medium leading-none tabular-nums text-[var(--text-primary)]">
                {summaryStats.total}
              </div>
            </div>
            <div className="tz-surface rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-muted)]">To do</div>
              <div className="mt-2 font-mono text-[26px] font-medium leading-none tabular-nums text-[var(--text-primary)]">
                {summaryStats.todo}
              </div>
            </div>
            <div className="tz-surface rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-muted)]">
                In progress
              </div>
              <div className="mt-2 font-mono text-[26px] font-medium leading-none tabular-nums text-[var(--warning)]">
                {summaryStats.inProgress}
              </div>
            </div>
            <div className="tz-surface rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-muted)]">
                Completed
              </div>
              <div className="mt-2 font-mono text-[26px] font-medium leading-none tabular-nums text-[var(--positive)]">
                {summaryStats.completed}
              </div>
            </div>
            <div className="tz-surface rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-muted)]">
                Overdue
              </div>
              <div className="mt-2 font-mono text-[26px] font-medium leading-none tabular-nums text-[var(--danger)]">
                {summaryStats.overdue}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="tz-surface rounded-2xl p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                    Recent tasks
                  </h3>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    {isOwner
                      ? "Latest assigned work in this room"
                      : "Tasks assigned to you in this room"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setActiveTab(isOwner ? "all-tasks" : "my-tasks")
                  }
                >
                  Open board
                </Button>
              </div>

              {(isOwner ? tasks : myTasks).length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-10 text-center text-[13px] text-[var(--text-muted)]">
                  No tasks created in this room yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {(isOwner ? tasks : myTasks).slice(0, 6).map((task) => (
                    <div
                      key={task._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/tasks/${task._id}`)}
                          className="truncate text-left text-[14px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
                        >
                          {task.title}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-muted)]">
                          <span>
                            {task.assignedTo?.name || "Unassigned"}
                          </span>
                          <span>·</span>
                          <span className="capitalize">{task.priority}</span>
                          {task.dueDate && (
                            <>
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                Due {formatDate(task.dueDate)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 font-mono text-[11px] capitalize text-[var(--text-secondary)]">
                        {task.status.replace("-", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="tz-surface rounded-2xl p-5">
              <div className="mb-4">
                <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                  Member productivity
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Completion progress by member
                </p>
              </div>

              <div className="space-y-4">
                {(room.members || []).map((m) => {
                  const pct =
                    m.assignedCount > 0
                      ? Math.round((m.completedCount / m.assignedCount) * 100)
                      : 0;
                  return (
                    <div key={m.userId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {m.name}
                        </span>
                        <span className="shrink-0 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                          {m.completedCount}/{m.assignedCount} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-raised)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent-ink)] transition-[width] duration-300 ease-zen"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB: ALL TASKS (OWNER) */}
      {activeTab === "all-tasks" && isOwner && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="text-[12px] font-medium text-[var(--text-muted)]">
                Member
              </label>
              <select
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                className="tz-input h-9 px-3 text-[13px]"
              >
                <option value="">All members</option>
                {(room.members || []).map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
            >
              <Plus size={16} strokeWidth={1.5} />
              <span>Assign task</span>
            </Button>
          </div>

          <RoomKanbanBoard
            tasks={visibleBoardTasks}
            currentUserId={currentUserId}
            isOwner={isOwner}
            onStatusChange={handleStatusChange}
            onOpenTask={(task) => navigate(`/tasks/${task._id}`)}
            onEditTask={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onDeleteTask={(task) =>
              setConfirmState({
                open: true,
                type: "delete-task",
                target: task,
                loading: false,
              })
            }
          />
        </div>
      )}

      {/* TAB: MY ASSIGNED TASKS */}
      {activeTab === "my-tasks" && (
        <RoomKanbanBoard
          tasks={myTasks}
          currentUserId={currentUserId}
          isOwner={isOwner}
          onStatusChange={handleStatusChange}
          onOpenTask={(task) => navigate(`/tasks/${task._id}`)}
          onEditTask={(task) => {
            setEditingTask(task);
            setTaskModalOpen(true);
          }}
          onDeleteTask={(task) =>
            setConfirmState({
              open: true,
              type: "delete-task",
              target: task,
              loading: false,
            })
          }
        />
      )}

      {/* TAB: MEMBERS */}
      {activeTab === "members" && (
        <section className="tz-surface overflow-hidden rounded-2xl">
          <div className="border-b border-[var(--border-hairline)] px-5 py-4">
            <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
              Room members
            </h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              Assigned, completed, and pending task counts per member
            </p>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {(room.members || []).map((m) => {
              const avatarSrc = m.avatar?.startsWith("/uploads")
                ? `${import.meta.env.VITE_API_URL}${m.avatar}`
                : m.avatar;
              const isSelf = m.userId === currentUserId;

              return (
                <div
                  key={m.userId}
                  className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={m.name}
                        className="h-10 w-10 shrink-0 rounded-xl border border-[var(--border-hairline)] object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] font-mono text-[13px] font-medium text-[var(--accent-ink)]">
                        {m.name?.[0]?.toUpperCase() || "U"}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-medium text-[var(--text-primary)]">
                          {m.name}
                          {isSelf ? " (you)" : ""}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                            m.role === "OWNER"
                              ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                              : "border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]"
                          }`}
                        >
                          {m.role === "OWNER" ? "Owner" : "Member"}
                        </span>
                      </div>
                      <div className="truncate text-[12px] text-[var(--text-muted)]">
                        {m.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-4 font-mono text-[12px] tabular-nums">
                      <div>
                        <span className="text-[var(--text-muted)]">
                          Assigned{" "}
                        </span>
                        <span className="font-medium text-[var(--text-primary)]">
                          {m.assignedCount}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">Done </span>
                        <span className="font-medium text-[var(--positive)]">
                          {m.completedCount}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">
                          Pending{" "}
                        </span>
                        <span className="font-medium text-[var(--warning)]">
                          {m.pendingCount}
                        </span>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setMemberFilter(m.userId);
                            setActiveTab("all-tasks");
                          }}
                        >
                          View tasks
                        </Button>
                        {!isSelf && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove ${m.name}`}
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                type: "remove-member",
                                target: m,
                                loading: false,
                              })
                            }
                            className="text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                          >
                            <UserMinus size={14} strokeWidth={1.5} />
                            <span>Remove</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB: SETTINGS (OWNER ONLY) */}
      {activeTab === "settings" && isOwner && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="tz-surface rounded-2xl p-6 lg:col-span-2">
            <h3 className="text-[16px] font-medium text-[var(--text-primary)]">
              Room details
            </h3>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Update the room name, description, or workspace icon.
            </p>

            <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Room name
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={settingsForm.name}
                  onChange={(e) =>
                    setSettingsForm((f) => ({ ...f, name: e.target.value }))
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
                  maxLength={500}
                  value={settingsForm.description}
                  onChange={(e) =>
                    setSettingsForm((f) => ({
                      ...f,
                      description: e.target.value,
                    }))
                  }
                  className="tz-input w-full px-3 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Icon
                </label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {ROOM_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setSettingsForm((f) => ({ ...f, icon: opt.key }))
                      }
                      className={`flex h-10 items-center justify-center rounded-xl border transition-colors ${
                        settingsForm.icon === opt.key
                          ? "border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <RoomIcon name={opt.key} size={17} strokeWidth={1.5} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end border-t border-[var(--border-hairline)] pt-4">
                <Button
                  type="submit"
                  variant="accent"
                  size="md"
                  disabled={savingSettings || !settingsForm.name.trim()}
                >
                  {savingSettings ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </form>
          </section>

          <section className="tz-surface flex flex-col justify-between rounded-2xl p-6">
            <div>
              <h3 className="text-[16px] font-medium text-[var(--danger)]">
                Delete room
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Permanently deletes this room, all tasks created inside it, and
                associated room notifications. This cannot be undone.
              </p>
            </div>

            <Button
              variant="danger"
              size="md"
              className="mt-6 w-full"
              onClick={() =>
                setConfirmState({
                  open: true,
                  type: "delete-room",
                  target: room,
                  loading: false,
                })
              }
            >
              <Trash2 size={15} strokeWidth={1.5} />
              <span>Delete room</span>
            </Button>
          </section>
        </div>
      )}

      {/* INVITE MODAL (OWNER) */}
      {inviteOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setInviteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="tz-enter w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
            style={{ boxShadow: "var(--shadow-float)" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h3 className="text-[16px] font-medium text-[var(--text-primary)]">
                Invite members
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close invite modal"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>

            <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
              Members can enter this code on the Join Room page to collaborate
              in <strong>{room.name}</strong>.
            </p>

            <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[var(--text-muted)]">
                  Joining code
                </span>
                <span
                  className={`font-mono text-[11px] font-medium ${
                    room.inviteCodeActive
                      ? "text-[var(--positive)]"
                      : "text-[var(--danger)]"
                  }`}
                >
                  {room.inviteCodeActive ? "Active" : "Disabled"}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <code className="font-mono text-[22px] font-medium tracking-[0.14em] tabular-nums text-[var(--text-primary)]">
                  {room.inviteCode}
                </code>
                <Button variant="secondary" size="sm" onClick={handleCopyInvite}>
                  {copiedCode ? (
                    <>
                      <Check size={14} strokeWidth={1.75} className="text-[var(--positive)]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} strokeWidth={1.5} />
                      <span>Copy</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={inviteBusy}
                onClick={handleRegenerateCode}
              >
                <RefreshCw size={14} strokeWidth={1.5} />
                <span>Regenerate code</span>
              </Button>
              <Button
                variant={room.inviteCodeActive ? "ghost" : "accent"}
                size="sm"
                disabled={inviteBusy}
                onClick={handleToggleInviteActive}
              >
                {room.inviteCodeActive
                  ? "Disable invitations"
                  : "Enable invitations"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ASSIGN / EDIT TASK MODAL */}
      <RoomTaskModal
        open={taskModalOpen}
        members={room.members || []}
        initialTask={editingTask}
        saving={taskSaving}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleTaskSubmit}
      />

      {/* CONFIRMATION DIALOG */}
      <ConfirmDialog
        open={confirmState.open}
        loading={confirmState.loading}
        title={
          confirmState.type === "delete-room"
            ? "Delete room?"
            : confirmState.type === "remove-member"
            ? "Remove member?"
            : confirmState.type === "leave-room"
            ? "Leave room?"
            : "Delete task?"
        }
        description={
          confirmState.type === "delete-room"
            ? `Deleting "${room.name}" permanently removes all room tasks and notifications for all members.`
            : confirmState.type === "remove-member"
            ? `Remove ${confirmState.target?.name} from "${room.name}"? Their open room tasks will be unassigned.`
            : confirmState.type === "leave-room"
            ? `Leave "${room.name}"? You will lose access to room tasks until invited again.`
            : `Delete "${confirmState.target?.title}"? This action cannot be undone.`
        }
        confirmLabel={
          confirmState.type === "delete-room"
            ? "Delete room"
            : confirmState.type === "remove-member"
            ? "Remove member"
            : confirmState.type === "leave-room"
            ? "Leave room"
            : "Delete task"
        }
        onCancel={() =>
          setConfirmState({ open: false, type: null, target: null, loading: false })
        }
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
