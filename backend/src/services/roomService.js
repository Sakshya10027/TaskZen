import crypto from "crypto";
import mongoose from "mongoose";
import { Room, ROOM_ROLES } from "../models/Room.js";
import { Task } from "../models/Task.js";
import { Notification } from "../models/Notification.js";
import { createRoomNotification } from "./notificationService.js";
import {
  emitToRoom,
  emitToUser,
  evictRoomChannel,
  joinUserSocketsToRoom,
  removeUserSocketsFromRoom,
} from "../utils/socket.js";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const INVITE_LENGTH = 8;

const makeHttpError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

export const generateInviteCode = async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const bytes = crypto.randomBytes(INVITE_LENGTH);
    let code = "";
    for (let i = 0; i < INVITE_LENGTH; i += 1) {
      code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
    }
    const exists = await Room.exists({ inviteCode: code });
    if (!exists) return code;
  }
  throw makeHttpError("Could not generate unique invitation code", 500);
};

export const assertValidObjectId = (id, label = "ID") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw makeHttpError(`Invalid ${label}`, 400);
  }
};

export const getRoomForMember = async (roomId, userId, { populate = false } = {}) => {
  assertValidObjectId(roomId, "room ID");
  let query = Room.findById(roomId);
  if (populate) {
    query = query
      .populate("owner", "name email avatar")
      .populate("members.userId", "name email avatar");
  }
  const room = await query;
  if (!room) {
    throw makeHttpError("Room not found", 404);
  }
  const uid = userId?.toString();
  const membership = room.members.find((m) => {
    const memberId = m.userId?._id ? m.userId._id.toString() : m.userId?.toString();
    return memberId === uid;
  });
  if (!membership) {
    throw makeHttpError("Forbidden: you are not a member of this room", 403);
  }
  return { room, membership };
};

export const requireRoomOwner = (room, userId) => {
  const ownerId = room.owner?._id ? room.owner._id.toString() : room.owner?.toString();
  if (ownerId !== userId?.toString()) {
    throw makeHttpError("Forbidden: only the room owner can perform this action", 403);
  }
};

export const isRoomMember = (room, userId) => {
  const uid = userId?.toString();
  return room.members.some((m) => {
    const memberId = m.userId?._id ? m.userId._id.toString() : m.userId?.toString();
    return memberId === uid;
  });
};

const aggregateRoomTaskStats = async (roomIds, now = new Date()) => {
  if (!roomIds.length) return new Map();
  const rows = await Task.aggregate([
    { $match: { roomId: { $in: roomIds } } },
    {
      $group: {
        _id: "$roomId",
        totalTasks: { $sum: 1 },
        todoTasks: { $sum: { $cond: [{ $eq: ["$status", "todo"] }, 1, 0] } },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ["$status", "in-progress"] }, 1, 0] },
        },
        completedTasks: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
        overdueTasks: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ["$status", "done"] },
                  { $ne: ["$endDate", null] },
                  { $lt: ["$endDate", now] },
                ],
              },
              1,
              0,
            ],
          },
        },
        lastTaskActivityAt: { $max: "$updatedAt" },
      },
    },
  ]);

  const statsMap = new Map();
  for (const row of rows) {
    statsMap.set(row._id.toString(), {
      totalTasks: row.totalTasks,
      todoTasks: row.todoTasks,
      inProgressTasks: row.inProgressTasks,
      completedTasks: row.completedTasks,
      pendingTasks: row.todoTasks + row.inProgressTasks,
      overdueTasks: row.overdueTasks,
      lastTaskActivityAt: row.lastTaskActivityAt,
    });
  }
  return statsMap;
};

const serializeRoom = (room, currentUserId, stats = null) => {
  const uid = currentUserId?.toString();
  const ownerObj = room.owner?._id ? room.owner : null;
  const ownerId = ownerObj ? ownerObj._id.toString() : room.owner?.toString();
  const isOwner = ownerId === uid;

  const membership = room.members.find((m) => {
    const memberId = m.userId?._id ? m.userId._id.toString() : m.userId?.toString();
    return memberId === uid;
  });

  return {
    _id: room._id,
    name: room.name,
    description: room.description || "",
    icon: room.icon || "layers",
    owner: ownerObj
      ? {
          _id: ownerObj._id,
          name: ownerObj.name,
          email: ownerObj.email,
          avatar: ownerObj.avatar,
        }
      : { _id: ownerId },
    myRole: membership?.role || (isOwner ? ROOM_ROLES.OWNER : ROOM_ROLES.MEMBER),
    isOwner,
    memberCount: room.members.length,
    inviteCode: isOwner ? room.inviteCode : undefined,
    inviteCodeActive: room.inviteCodeActive,
    settings: room.settings || { joinMode: "direct" },
    stats: stats || {
      totalTasks: 0,
      todoTasks: 0,
      inProgressTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      lastTaskActivityAt: null,
    },
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
};

export const createRoom = async ({ name, description = "", icon = "layers" }, currentUser) => {
  const inviteCode = await generateInviteCode();
  const room = await Room.create({
    name: name.trim(),
    description: description.trim(),
    icon,
    owner: currentUser._id,
    members: [
      {
        userId: currentUser._id,
        role: ROOM_ROLES.OWNER,
        joinedAt: new Date(),
      },
    ],
    inviteCode,
    inviteCodeActive: true,
    settings: { joinMode: "direct" },
  });

  joinUserSocketsToRoom(currentUser._id, room._id);

  const populated = await Room.findById(room._id)
    .populate("owner", "name email avatar")
    .populate("members.userId", "name email avatar");

  const serialized = serializeRoom(populated, currentUser._id);
  emitToUser(currentUser._id, "room:created", serialized);
  return serialized;
};

export const listUserRooms = async (currentUser, { q = "" } = {}) => {
  const filter = { "members.userId": currentUser._id };
  if (q && q.trim()) {
    filter.$or = [
      { name: { $regex: q.trim(), $options: "i" } },
      { description: { $regex: q.trim(), $options: "i" } },
    ];
  }

  const rooms = await Room.find(filter)
    .populate("owner", "name email avatar")
    .sort({ updatedAt: -1 });

  const roomIds = rooms.map((r) => r._id);
  const statsMap = await aggregateRoomTaskStats(roomIds);

  return rooms.map((room) =>
    serializeRoom(room, currentUser._id, statsMap.get(room._id.toString()))
  );
};

export const getRoomDetail = async (roomId, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id, {
    populate: true,
  });

  const statsMap = await aggregateRoomTaskStats([room._id]);
  const stats = statsMap.get(room._id.toString());

  const membersWithStats = await buildMembersWithStats(room);
  return {
    ...serializeRoom(room, currentUser._id, stats),
    members: membersWithStats,
  };
};

const buildMembersWithStats = async (room) => {
  const perMemberRows = await Task.aggregate([
    { $match: { roomId: room._id, assignedTo: { $ne: null } } },
    {
      $group: {
        _id: "$assignedTo",
        assignedCount: { $sum: 1 },
        completedCount: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
        pendingCount: { $sum: { $cond: [{ $ne: ["$status", "done"] }, 1, 0] } },
      },
    },
  ]);

  const countsByUser = new Map(
    perMemberRows.map((r) => [
      r._id.toString(),
      {
        assignedCount: r.assignedCount,
        completedCount: r.completedCount,
        pendingCount: r.pendingCount,
      },
    ])
  );

  return room.members.map((m) => {
    const userObj = m.userId?._id ? m.userId : null;
    const uid = userObj ? userObj._id.toString() : m.userId.toString();
    const counts = countsByUser.get(uid) || {
      assignedCount: 0,
      completedCount: 0,
      pendingCount: 0,
    };

    return {
      userId: uid,
      name: userObj?.name || "Member",
      email: userObj?.email || "",
      avatar: userObj?.avatar || null,
      role: m.role,
      joinedAt: m.joinedAt,
      ...counts,
    };
  });
};

export const getRoomMembers = async (roomId, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id, {
    populate: true,
  });
  return buildMembersWithStats(room);
};

export const updateRoom = async (roomId, updates, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);

  if (typeof updates.name === "string") room.name = updates.name.trim();
  if (typeof updates.description === "string")
    room.description = updates.description.trim();
  if (typeof updates.icon === "string") room.icon = updates.icon;

  await room.save();

  const populated = await Room.findById(room._id).populate(
    "owner",
    "name email avatar"
  );
  const statsMap = await aggregateRoomTaskStats([room._id]);
  const stats = statsMap.get(room._id.toString());

  emitToRoom(room._id, "room:updated", {
    roomId: room._id.toString(),
    name: room.name,
    description: room.description,
    icon: room.icon,
    inviteCodeActive: room.inviteCodeActive,
  });

  return serializeRoom(populated, currentUser._id, stats);
};

export const regenerateRoomInviteCode = async (roomId, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);

  room.inviteCode = await generateInviteCode();
  await room.save();

  emitToRoom(room._id, "room:updated", {
    roomId: room._id.toString(),
    inviteCodeActive: room.inviteCodeActive,
  });

  return {
    roomId: room._id.toString(),
    inviteCode: room.inviteCode,
    inviteCodeActive: room.inviteCodeActive,
  };
};

export const updateRoomInviteSettings = async (
  roomId,
  { inviteCodeActive, joinMode },
  currentUser
) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);

  if (typeof inviteCodeActive === "boolean") {
    room.inviteCodeActive = inviteCodeActive;
  }
  if (joinMode === "direct" || joinMode === "approval") {
    room.settings = { ...(room.settings || {}), joinMode };
  }
  await room.save();

  emitToRoom(room._id, "room:updated", {
    roomId: room._id.toString(),
    inviteCodeActive: room.inviteCodeActive,
    settings: room.settings,
  });

  return {
    roomId: room._id.toString(),
    inviteCode: room.inviteCode,
    inviteCodeActive: room.inviteCodeActive,
    settings: room.settings,
  };
};

export const joinRoomByCode = async ({ code }, currentUser) => {
  const normalizedCode = (code || "").trim().toUpperCase();
  if (!normalizedCode) {
    throw makeHttpError("Invitation code is required", 400);
  }

  const room = await Room.findOne({ inviteCode: normalizedCode });
  if (!room) {
    throw makeHttpError("Invalid invitation code", 404);
  }
  if (!room.inviteCodeActive) {
    throw makeHttpError("Invitations are disabled for this room", 403);
  }
  if (room.settings?.joinMode === "approval") {
    throw makeHttpError("This room requires owner approval to join", 403);
  }

  if (isRoomMember(room, currentUser._id)) {
    throw makeHttpError("You have already joined this room", 409);
  }

  room.members.push({
    userId: currentUser._id,
    role: ROOM_ROLES.MEMBER,
    joinedAt: new Date(),
  });
  await room.save();

  joinUserSocketsToRoom(currentUser._id, room._id);

  await createRoomNotification({
    userId: room.owner,
    type: "ROOM_JOINED",
    room,
    message: `${currentUser.name} joined room "${room.name}"`,
    metadata: {
      actorId: currentUser._id.toString(),
      actorName: currentUser.name,
    },
  });

  emitToRoom(room._id, "room:member_joined", {
    roomId: room._id.toString(),
    member: {
      userId: currentUser._id.toString(),
      name: currentUser.name,
      email: currentUser.email,
      avatar: currentUser.avatar || null,
      role: ROOM_ROLES.MEMBER,
    },
  });

  return getRoomDetail(room._id, currentUser);
};

export const removeRoomMember = async (roomId, targetUserId, currentUser) => {
  assertValidObjectId(targetUserId, "user ID");
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);

  if (targetUserId.toString() === currentUser._id.toString()) {
    throw makeHttpError(
      "Room owner cannot remove themselves. Delete the room instead.",
      400
    );
  }

  if (!isRoomMember(room, targetUserId)) {
    throw makeHttpError("Member not found in this room", 404);
  }

  room.members = room.members.filter(
    (m) => m.userId.toString() !== targetUserId.toString()
  );
  await room.save();

  // Unassign incomplete tasks held by the removed member
  await Task.updateMany(
    {
      roomId: room._id,
      assignedTo: targetUserId,
      status: { $ne: "done" },
    },
    { $set: { assignedTo: null } }
  );

  removeUserSocketsFromRoom(targetUserId, room._id);

  await createRoomNotification({
    userId: targetUserId,
    type: "ROOM_MEMBER_REMOVED",
    room,
    message: `You were removed from room "${room.name}"`,
    metadata: {
      actorName: currentUser.name,
    },
  });

  const payload = {
    roomId: room._id.toString(),
    userId: targetUserId.toString(),
  };
  emitToRoom(room._id, "room:member_removed", payload);
  emitToUser(targetUserId, "room:member_removed", payload);

  return { message: "Member removed", ...payload };
};

export const leaveRoom = async (roomId, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  const ownerId = room.owner.toString();
  const uid = currentUser._id.toString();

  if (ownerId === uid) {
    throw makeHttpError(
      "Room owner cannot leave the room. Delete the room instead.",
      400
    );
  }

  room.members = room.members.filter((m) => m.userId.toString() !== uid);
  await room.save();

  await Task.updateMany(
    {
      roomId: room._id,
      assignedTo: currentUser._id,
      status: { $ne: "done" },
    },
    { $set: { assignedTo: null } }
  );

  removeUserSocketsFromRoom(currentUser._id, room._id);

  const payload = {
    roomId: room._id.toString(),
    userId: uid,
  };
  emitToRoom(room._id, "room:member_removed", payload);
  return { message: "Left room", ...payload };
};

export const deleteRoom = async (roomId, currentUser) => {
  const { room } = await getRoomForMember(roomId, currentUser._id);
  requireRoomOwner(room, currentUser._id);

  const tasks = await Task.find({ roomId: room._id }).select(
    "_id createdBy assignedTo"
  );
  const memberIds = room.members.map((m) => m.userId.toString());

  await Task.deleteMany({ roomId: room._id });
  await Notification.deleteMany({ room: room._id });
  await Room.findByIdAndDelete(room._id);

  for (const t of tasks) {
    const id = t._id.toString();
    if (t.createdBy) emitToUser(t.createdBy, "task:deleted", { id });
    if (t.assignedTo && t.assignedTo.toString() !== t.createdBy?.toString()) {
      emitToUser(t.assignedTo, "task:deleted", { id });
    }
  }

  const deletedPayload = { roomId: room._id.toString(), name: room.name };
  emitToRoom(room._id, "room:deleted", deletedPayload);
  for (const memberId of memberIds) {
    emitToUser(memberId, "room:deleted", deletedPayload);
  }
  evictRoomChannel(room._id);

  return { message: "Room deleted", roomId: room._id.toString() };
};
