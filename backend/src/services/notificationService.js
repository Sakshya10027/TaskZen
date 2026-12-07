import { Notification } from "../models/Notification.js";
import { emitToUser } from "../utils/socket.js";

export const createNotificationForTaskEvent = async ({
  userId,
  type,
  task,
  message,
}) => {
  const notification = await Notification.create({
    user: userId,
    type,
    task: task._id,
    room: task.roomId || null,
    message,
    metadata: {
      taskTitle: task.title,
      status: task.status,
      priority: task.priority,
    roomId: task.roomId ? task.roomId.toString() : undefined,
  },
  });
emitToUser(userId, "notification:new", notification);
return notification;
};

export const createRoomNotification = async ({
  userId,
  type,
  room,
  task = null,
  message,
  metadata = {},
}) => {
  if (!userId) return null;
  const roomId = room?._id || room || null;
  const notification = await Notification.create({
    user: userId,
    type,
    room: roomId,
    task: task?._id || null,
    message,
    metadata: {
      ...metadata,
      roomId: roomId ? roomId.toString() : undefined,
      roomName: room?.name || metadata.roomName,
      taskTitle: task?.title || metadata.taskTitle,
      status: task?.status || metadata.status,
      priority: task?.priority || metadata.priority,
    },
  });
  emitToUser(userId, "notification:new", notification);
  return notification;
};

export const getNotificationsForUser = async (userId) =>
Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(100);

export const markNotificationsRead = async (userId) =>
Notification.updateMany(
  { user: userId, read: false },
  { $set: { read: true } }
);
