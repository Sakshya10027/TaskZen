import mongoose from "mongoose";
import { Task } from "../models/Task.js";
import { Room, ROOM_ROLES } from "../models/Room.js";
import { User } from "../models/User.js";
import { emitToUser } from "../utils/socket.js";
import {
  createNotificationForTaskEvent,
  createRoomNotification,
} from "./notificationService.js";
import { getRoomForMember, isRoomMember } from "./roomService.js";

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

export const listTasks = async (
  { status, priority, q, dueFrom, dueTo, scope = "all" },
  currentUser
) => {
  const userId = currentUser?._id;
  const clauses = [];

  if (status) clauses.push({ status });
  if (priority) clauses.push({ priority });
  if (q && q.trim()) clauses.push({ title: { $regex: q.trim(), $options: "i" } });
  if (dueFrom || dueTo) {
    const due = {};
    if (dueFrom) due.$gte = new Date(dueFrom);
    if (dueTo) due.$lte = new Date(dueTo);
    clauses.push({ dueDate: due });
  }

    const personalScope = {
      $and: [
        { $or: [{ roomId: null }, { roomId: { $exists: false } }] },
        { $or: [{ createdBy: userId }, { assignedTo: userId }] },
      ],
    };

    const roomScope = {
      roomId: { $ne: null },
      assignedTo: userId,
    };

    let userScope;
    if(scope === "personal") {
      userScope = personalScope;
} else if (scope === "room") {
  userScope = roomScope;
} else {
  userScope = { $or: [personalScope, roomScope] };
}

const filter = clauses.length ? { $and: [userScope, ...clauses] } : userScope;
return Task.find(filter)
  .populate(POPULATE_TASK)
  .sort({ createdAt: -1 });
};

const authorizeTaskAccess = async (task, currentUser) => {
  const uid = currentUser?._id?.toString();
  if (!task.roomId) {
    const allowed =
      task.createdBy?.toString() === uid ||
      task.assignedTo?.toString() === uid;
    if (!allowed) throw makeHttpError("Forbidden", 403);
    return { room: null, isRoomOwner: false };
  }

  const roomId = task.roomId?._id ? task.roomId._id : task.roomId;
  const { room, membership } = await getRoomForMember(roomId, currentUser._id);
  const isRoomOwner = membership.role === ROOM_ROLES.OWNER;
  const assignedId = task.assignedTo?._id
    ? task.assignedTo._id.toString()
    : task.assignedTo?.toString();

  if (!isRoomOwner && assignedId !== uid) {
    throw makeHttpError("Forbidden", 403);
  }
  return { room, isRoomOwner };
};

export const getTaskById = async (id, currentUser) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw makeHttpError("Invalid task ID", 400);
  }
  const raw = await Task.findById(id);
  if (!raw) return null;
  await authorizeTaskAccess(raw, currentUser);
  return Task.findById(id).populate(POPULATE_TASK);
};

export const createTask = async (data, currentUser) => {
  const payload = {
    ...data,
    roomId: null,
    createdBy: currentUser._id,
  };
  const task = await Task.create(payload);

  const createdId = task.createdBy?.toString();
  const assignedId = task.assignedTo?.toString();
  if (createdId) emitToUser(createdId, "task:created", task);
  if (assignedId && assignedId !== createdId) {
    emitToUser(assignedId, "task:created", task);
  }

  if (createdId) {
    await createNotificationForTaskEvent({
      userId: task.createdBy,
      type: "task_created",
      task,
      message: `Task "${task.title}" created`,
    });
  }
  if (task.assignedTo) {
    await createNotificationForTaskEvent({
      userId: task.assignedTo,
      type: "task_assigned",
      task,
      message: `You have been assigned to task "${task.title}"`,
    });
  }
  return Task.findById(task._id).populate(POPULATE_TASK);
};

export const updateTask = async (id, updates, currentUser) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw makeHttpError("Invalid task ID", 400);
  }
  const prev = await Task.findById(id);
  if (!prev) {
    throw makeHttpError("Task not found", 404);
  }

    const { room, isRoomOwner } = await authorizeTaskAccess(prev, currentUser);
    const uid = currentUser._id.toString();

    let cleanUpdates = { ...updates };
    delete cleanUpdates.roomId;
    delete cleanUpdates.createdBy;

    if (room && !isRoomOwner) {
      const disallowed = Object.keys(cleanUpdates).filter((k) => k !== "status");
      if (disallowed.length > 0) {
        throw makeHttpError(
          "Forbidden: room members can only update task status",
          403
        );
      }
      cleanUpdates = { status: cleanUpdates.status };
    }

    if (room && isRoomOwner && cleanUpdates.assignedTo !== undefined) {
      if (!cleanUpdates.assignedTo || !isRoomMember(room, cleanUpdates.assignedTo)) {
        throw makeHttpError("Assigned user must be a member of this room", 400);
      }
    }

    let completedNow = false;
      if (cleanUpdates.status === "done" && prev.status !== "done") {
        cleanUpdates.completedAt = new Date();
        completedNow = true;
      } else if (
        cleanUpdates.status &&
        cleanUpdates.status !== "done" &&
        prev.status === "done"
      ) {
        cleanUpdates.completedAt = null;
      }

      const task = await Task.findByIdAndUpdate(id, cleanUpdates, {
        new: true,
      }).populate(POPULATE_TASK);

      if (completedNow) {
        const xpByPriority = { low: 10, medium: 25, high: 50 };
        const xpGain = xpByPriority[task.priority] || 10;
        const user = await User.findById(currentUser._id);
        if (user) {
          user.xp = (user.xp || 0) + xpGain;
          await user.save();
        }
      }

      const createdId = task.createdBy?._id
        ? task.createdBy._id.toString()
        : task.createdBy?.toString();
      const assignedId = task.assignedTo?._id
        ? task.assignedTo._id.toString()
        : task.assignedTo?.toString();

      if (room) {
        if (assignedId) emitToUser(assignedId, "task:updated", task);
        const roomPayload = { roomId: room._id.toString(), task };
        const ownerId = room.owner.toString();
        emitToUser(ownerId, "room:task_updated", roomPayload);
        if (assignedId && assignedId !== ownerId) {
          emitToUser(assignedId, "room:task_updated", roomPayload);
        }
        if (completedNow) {
          emitToUser(ownerId, "room:task_completed", roomPayload);
          if (assignedId && assignedId !== ownerId) {
            emitToUser(assignedId, "room:task_completed", roomPayload);
          }
          if (ownerId !== uid) {
            await createRoomNotification({
              userId: room.owner,
              type: "ROOM_TASK_COMPLETED",
              room,
              task,
              message: `${currentUser.name} completed "${task.title}" in ${room.name}`,
              metadata: { actorName: currentUser.name },
            });
          }
        }
        return task;
      }

      if (createdId) emitToUser(createdId, "task:updated", task);
      if (assignedId && assignedId !== createdId) {
        emitToUser(assignedId, "task:updated", task);
      }

      if (createdId) {
        await createNotificationForTaskEvent({
          userId: createdId,
          type: "task_updated",
          task,
          message: `Task "${task.title}" has been updated`,
        });
      }
      if (assignedId && assignedId !== createdId) {
        await createNotificationForTaskEvent({
          userId: assignedId,
          type: "task_updated",
          task,
          message: `Task "${task.title}" has been updated`,
        });
      }

      if (completedNow) {
        if (createdId) {
          await createNotificationForTaskEvent({
            userId: createdId,
            type: "task_completed",
            task,
            message: `Task "${task.title}" has been completed`,
          });
        }
        if (assignedId && assignedId !== createdId) {
          await createNotificationForTaskEvent({
            userId: assignedId,
            type: "task_completed",
            task,
            message: `Task "${task.title}" has been completed`,
          });
        }
      }
      return task;
    };

      export const deleteTask = async (id, currentUser = null) => {
        if (!mongoose.Types.ObjectId.isValid(id)) {
          throw makeHttpError("Invalid task ID", 400);
        }
        const task = await Task.findById(id);
        if (!task) return null;

        if (currentUser) {
          const uid = currentUser._id.toString();
          if (task.roomId) {
            const room = await Room.findById(task.roomId);
            if (!room || room.owner.toString() !== uid) {
              throw makeHttpError(
                "Forbidden: only the room owner can delete room tasks",
                403
              );
            }
          } else if (task.createdBy?.toString() !== uid) {
            throw makeHttpError("Forbidden", 403);
          }
        }

        await Task.findByIdAndDelete(id);
        const createdId = task.createdBy?.toString();
        const assignedId = task.assignedTo?.toString();
        if (task.roomId) {
          const payload = { roomId: task.roomId.toString(), taskId: id.toString() };
          if (createdId) emitToUser(createdId, "room:task_deleted", payload);
          if (assignedId) {
            emitToUser(assignedId, "task:deleted", { id });
            if (assignedId !== createdId) {
              emitToUser(assignedId, "room:task_deleted", payload);
            }
          }
          return task;
        }

        if (createdId) emitToUser(createdId, "task:deleted", { id });
        if (assignedId && assignedId !== createdId) {
          emitToUser(assignedId, "task:deleted", { id });
        }

        if (createdId) {
          await createNotificationForTaskEvent({
            userId: task.createdBy,
            type: "task_deleted",
            task,
            message: `Task "${task.title}" has been deleted`,
          });
        }
        if (assignedId && assignedId !== createdId) {
          await createNotificationForTaskEvent({
            userId: task.assignedTo,
            type: "task_deleted",
            task,
            message: `Task "${task.title}" has been deleted`,
          });
        }
        return task;
      };

      export const addCommentToTask = async (id, { text }, currentUser) => {
        if (!mongoose.Types.ObjectId.isValid(id)) {
          throw makeHttpError("Invalid task ID", 400);
        }
        const task = await Task.findById(id);
        if (!task) {
          throw makeHttpError("Task not found", 404);
        }
        const { room } = await authorizeTaskAccess(task, currentUser);

        task.comments.push({ text, author: currentUser._id });
        await task.save();
        const populated = await Task.findById(task._id).populate(POPULATE_TASK);

        const createdId = populated.createdBy?._id
          ? populated.createdBy._id.toString()
          : populated.createdBy?.toString();
        const assignedId = populated.assignedTo?._id
          ? populated.assignedTo._id.toString()
          : populated.assignedTo?.toString();

          if (createdId) emitToUser(createdId, "task:comment_added", populated);
          if (assignedId && assignedId !== createdId) {
            emitToUser(assignedId, "task:comment_added", populated);
          }
          if (room) {
            const roomPayload = { roomId: room._id.toString(), task: populated };
            if (createdId) emitToUser(createdId, "room:task_updated", roomPayload);
            if (assignedId && assignedId !== createdId) {
              emitToUser(assignedId, "room:task_updated", roomPayload);
            }
          }

          const uid = currentUser._id.toString();
          if (assignedId && assignedId !== uid) {
            await createNotificationForTaskEvent({
              userId: assignedId,
              type: "comment_added",
              task,
              message: `New comment on task "${task.title}"`,
            });
          } else if (createdId && createdId !== uid) {
            await createNotificationForTaskEvent({
              userId: createdId,
              type: "comment_added",
              task,
              message: `New comment on task "${task.title}"`,
            });
          }

          return populated;
        };
