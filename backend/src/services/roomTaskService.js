import { Task } from "../models/Task.js";
import { User } from "../models/User.js";
import { ROOM_ROLES } from "../models/Room.js";
import { createRoomNotification } from "./notificationService.js";
import {
  assertValidObjectId,
  getRoomForMember,
  isRoomMember,
  requireRoomOwner,
} from "./roomService.js";
import { emitToUser } from "../utils/socket.js";

const makeHttpError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const POPULATE_TASK = [
  { path: "assignedTo", select: "name email avatar" },
  { path: "createdBy", select: "name email avatar" },
  { path: "roomId", select: "name icon owner" },
  { path: "comments.author", select: "name email avatar" },
];

const emitTaskEventToAuthorized = (room, task, event, payload, extraUserIds = []) => {
  const recipients = new Set();
  if (room?.owner) recipients.add(room.owner.toString());
  const assignedId = task?.assignedTo?._id
    ? task.assignedTo._id.toString()
    : task?.assignedTo?.toString();
  if (assignedId) recipients.add(assignedId);
  for (const uid of extraUserIds) {
    if (uid) recipients.add(uid.toString());
  }
  for (const uid of recipients) {
    emitToUser(uid, event, payload);
  }
};

export const listRoomTasks = async (
  roomId,
  { status, priority, q, assignedTo, page = 1, limit = 100, myOnly = false } = {},
  currentUser
) => {
  const { room, membership } = await getRoomForMember(roomId, currentUser._id);
  const isOwner = membership.role === ROOM_ROLES.OWNER;

  const filter = { roomId: room._id };
  if (!isOwner || myOnly) {
    filter.assignedTo = currentUser._id;
  } else if (assignedTo) {
    assertValidObjectId(assignedTo, "assigned user ID");
    filter.assignedTo = assignedTo;
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (q && q.trim()) filter.title = { $regex: q.trim(), $options: "i" };

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate(POPULATE_TASK)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

export const createRoomTask = async (roomId, data, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);

  if (!data.assignedTo) {
    throw makeHttpError("Assigned member is required", 400);
  }
  assertValidObjectId(data.assignedTo, "assigned member ID");
  if (!isRoomMember(room, data.assignedTo)) {
    throw makeHttpError("Assigned user must be a member of this room", 400);
  }

  if (
    data.startDate &&
    data.endDate &&
    new Date(data.endDate) <= new Date(data.startDate)
  ) {
    throw makeHttpError("End time must be after start time", 400);
  }

  const payload = {
    title: data.title.trim(),
    description: data.description?.trim() || "",
    priority: data.priority || "medium",
    status: data.status || "todo",
    dueDate: data.dueDate || undefined,
    startDate: data.startDate || undefined,
    endDate: data.endDate || undefined,
    roomId: room._id,
    createdBy: currentUser._id,
    assignedTo: data.assignedTo,
  };

  const created = await Task.create(payload);
  const populated = await Task.findById(created._id).populate(POPULATE_TASK);

  await createRoomNotification({
    userId: data.assignedTo,
    type: "TASK_ASSIGNED",
    room,
    task: populated,
    message: `Assigned "${populated.title}" to you in ${room.name}`,
    metadata: { actorName: currentUser.name },
  });

  emitTaskEventToAuthorized(room, populated, "room:task_created", {
    roomId: room._id.toString(),
    task: populated,
  });
  emitToUser(data.assignedTo, "task:created", populated);

  return populated;
};

export const getRoomTaskById = async (roomId, taskId, currentUser) => {
  const { room, membership } = await getRoomForMember(roomId, currentUser._id);
  assertValidObjectId(taskId, "task ID");

  const task = await Task.findOne({ _id: taskId, roomId: room._id }).populate(
    POPULATE_TASK
  );
  if (!task) {
    throw makeHttpError("Task not found in this room", 404);
  }

  const isOwner = membership.role === ROOM_ROLES.OWNER;
  const assignedId = task.assignedTo?._id
    ? task.assignedTo._id.toString()
    : task.assignedTo?.toString();

  if (!isOwner && assignedId !== currentUser._id.toString()) {
    throw makeHttpError(
      "Forbidden: you can only access tasks assigned to you",
      403
    );
  }

  return task;
};

export const updateRoomTask = async (roomId, taskId, updates, currentUser) => {
  const { room, membership } = await getRoomForMember(roomId, currentUser._id);
  assertValidObjectId(taskId, "task ID");

  const prev = await Task.findOne({ _id: taskId, roomId: room._id });
  if (!prev) {
    throw makeHttpError("Task not found in this room", 404);
  }

  const isOwner = membership.role === ROOM_ROLES.OWNER;
  const prevAssignedId = prev.assignedTo ? prev.assignedTo.toString() : null;
  const uid = currentUser._id.toString();

  if (!isOwner) {
    if (prevAssignedId !== uid) {
      throw makeHttpError(
        "Forbidden: you can only update tasks assigned to you",
        403
      );
    }
    const disallowedKeys = Object.keys(updates).filter((k) => k !== "status");
    if (disallowedKeys.length > 0) {
      throw makeHttpError(
        "Forbidden: room members can only update task status",
        403
      );
    }
  }

  const sanitizedUpdates = {};
  if (isOwner) {
    if (typeof updates.title === "string") {
      if (!updates.title.trim()) {
        throw makeHttpError("Task title cannot be empty", 400);
      }
      sanitizedUpdates.title = updates.title.trim();
    }
    if (typeof updates.description === "string") {
      sanitizedUpdates.description = updates.description.trim();
    }
    if (updates.priority !== undefined) sanitizedUpdates.priority = updates.priority;
    if (updates.dueDate !== undefined) sanitizedUpdates.dueDate = updates.dueDate;
    if (updates.startDate !== undefined) sanitizedUpdates.startDate = updates.startDate;
    if (updates.endDate !== undefined) sanitizedUpdates.endDate = updates.endDate;

    const effectiveStart =
      sanitizedUpdates.startDate !== undefined
        ? sanitizedUpdates.startDate
        : prev.startDate;
    const effectiveEnd =
      sanitizedUpdates.endDate !== undefined ? sanitizedUpdates.endDate : prev.endDate;
    if (
      effectiveStart &&
      effectiveEnd &&
      new Date(effectiveEnd) <= new Date(effectiveStart)
    ) {
      throw makeHttpError("End time must be after start time", 400);
    }

    if (updates.assignedTo !== undefined) {
      if (!updates.assignedTo) {
        throw makeHttpError("Assigned member is required", 400);
      }
      assertValidObjectId(updates.assignedTo, "assigned member ID");
      if (!isRoomMember(room, updates.assignedTo)) {
        throw makeHttpError(
          "Assigned user must be a member of this room",
          400
        );
      }
      sanitizedUpdates.assignedTo = updates.assignedTo;
    }
  }

  let completedNow = false;
  if (updates.status !== undefined) {
    if (!["todo", "in-progress", "done"].includes(updates.status)) {
      throw makeHttpError("Invalid status value", 400);
    }
    sanitizedUpdates.status = updates.status;
    if (updates.status === "done" && prev.status !== "done") {
      sanitizedUpdates.completedAt = new Date();
      completedNow = true;
    } else if (updates.status !== "done" && prev.status === "done") {
      sanitizedUpdates.completedAt = null;
    }
  }

  const updated = await Task.findByIdAndUpdate(taskId, sanitizedUpdates, {
    new: true,
  }).populate(POPULATE_TASK);

  if (completedNow) {
    const xpByPriority = { low: 10, medium: 25, high: 50 };
    const xpGain = xpByPriority[updated.priority] || 10;
    const user = await User.findById(currentUser._id);
    if (user) {
      user.xp = (user.xp || 0) + xpGain;
      await user.save();
    }
  }

  const nextAssignedId = updated.assignedTo?._id
    ? updated.assignedTo._id.toString()
    : null;
  const reassigned =
    nextAssignedId && prevAssignedId !== nextAssignedId;

  if (reassigned) {
    await createRoomNotification({
      userId: nextAssignedId,
      type: "TASK_REASSIGNED",
      room,
      task: updated,
      message: `Reassigned "${updated.title}" to you in ${room.name}`,
      metadata: { actorName: currentUser.name },
    });
  } else if (isOwner && nextAssignedId && nextAssignedId !== uid && !completedNow) {
    await createRoomNotification({
      userId: nextAssignedId,
      type: "ROOM_TASK_UPDATED",
      room,
      task: updated,
      message: `Task "${updated.title}" in ${room.name} was updated`,
      metadata: { actorName: currentUser.name },
    });
  }

  if (completedNow && room.owner.toString() !== uid) {
    await createRoomNotification({
      userId: room.owner,
      type: "ROOM_TASK_COMPLETED",
      room,
      task: updated,
      message: `${currentUser.name} completed "${updated.title}" in ${room.name}`,
      metadata: { actorName: currentUser.name },
    });
  }

  const eventPayload = {
    roomId: room._id.toString(),
    task: updated,
  };
  emitTaskEventToAuthorized(
    room,
    updated,
    "room:task_updated",
    eventPayload
  );
  if (reassigned && prevAssignedId && prevAssignedId !== room.owner.toString()) {
    emitToUser(prevAssignedId, "room:task_deleted", {
      roomId: room._id.toString(),
      taskId: updated._id.toString(),
    });
  }
  if (reassigned && prevAssignedId) {
    emitToUser(prevAssignedId, "task:deleted", { id: updated._id.toString() });
  }
  if (nextAssignedId) {
    emitToUser(
      nextAssignedId,
      reassigned ? "task:created" : "task:updated",
      updated
    );
  }

  if (completedNow) {
    emitTaskEventToAuthorized(room, updated, "room:task_completed", eventPayload);
  }

  return updated;
};

export const deleteRoomTask = async (roomId, taskId, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);
  assertValidObjectId(taskId, "task ID");

  const task = await Task.findOne({ _id: taskId, roomId: room._id });
  if (!task) {
    throw makeHttpError("Task not found in this room", 404);
  }

  await Task.findByIdAndDelete(taskId);

  emitTaskEventToAuthorized(room, task, "room:task_deleted", {
    roomId: room._id.toString(),
    taskId: taskId.toString(),
  });
  if (task.assignedTo) {
    emitToUser(task.assignedTo, "task:deleted", {
      id: taskId.toString(),
    });
  }

  return { message: "Task deleted", id: taskId.toString() };
};
