import { Task } from "../models/Task.js";
import { Notification } from "../models/Notification.js";
import { emitToUser } from "../utils/socket.js";

export const startOverdueChecker = () => {
  const checkStart = async () => {
    const now = new Date();
    const toStart = await Task.find({
      startDate: { $lte: now },
      status: "todo",
    });
    if (toStart.length) {
      for (const task of toStart) {
        task.status = "in-progress";
        await task.save();
        const createdId = task.createdBy?.toString();
        const assignedId = task.assignedTo?.toString();
        if (createdId) emitToUser(createdId, "task:updated", task);
        if (assignedId && assignedId !== createdId) {
          emitToUser(assignedId, "task:updated", task);
        }
        if (task.roomId) {
          const payload = { roomId: task.roomId.toString(), task };
          if (createdId) emitToUser(createdId, "room:task_updated", payload);
          if (assignedId && assignedId !== createdId) {
            emitToUser(assignedId, "room:task_updated", payload);
          }
        }
      }
    }
  };

  const checkEnd = async () => {
    const now = new Date();
    const toComplete = await Task.find({
      endDate: { $lte: now },
      status: { $ne: "done" },
    });
    if (toComplete.length) {
      for (const task of toComplete) {
        task.status = "done";
        task.completedAt = now;
        await task.save();
        const createdId = task.createdBy?.toString();
        const assignedId = task.assignedTo?.toString();
        if (createdId) emitToUser(createdId, "task:updated", task);
        if (assignedId && assignedId !== createdId) {
          emitToUser(assignedId, "task:updated", task);
        }
        if (task.roomId) {
          const payload = { roomId: task.roomId.toString(), task };
          if (createdId) emitToUser(createdId, "room:task_updated", payload);
          if (assignedId && assignedId !== createdId) {
            emitToUser(assignedId, "room:task_updated", payload);
          }
        }
      }
    }
  };

  const checkOverdue = async () => {
    const now = new Date();
    const overdue = await Task.find({
      endDate: { $lte: now },
      status: { $ne: "done" },
      $or: [
        { overdueNotifiedAt: { $exists: false } },
        { overdueNotifiedAt: null },
      ],
    });
    if (overdue.length) {
      for (const task of overdue) {
        task.overdueNotifiedAt = now;
        await task.save();
        if (task.assignedTo) {
          const notif = await Notification.create({
            user: task.assignedTo,
            type: "task_overdue",
            task: task._id,
            room: task.roomId || null,
            message: `Task "${task.title}" is overdue`,
            metadata: {
              priority: task.priority,
              endDate: task.endDate,
              roomId: task.roomId ? task.roomId.toString() : undefined,
            },
          });
          emitToUser(task.assignedTo, "notification:new", notif);
        }
      }
    }
  };

  setInterval(checkStart, 5 * 1000);
  setInterval(checkEnd, 10 * 1000);
  setInterval(checkOverdue, 60 * 1000);
};
