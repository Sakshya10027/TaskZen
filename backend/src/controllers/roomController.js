import {
  createRoom,
  deleteRoom,
  getRoomDetail,
  getRoomMembers,
  joinRoomByCode,
  leaveRoom,
  listUserRooms,
  regenerateRoomInviteCode,
  removeRoomMember,
  updateRoom,
  updateRoomInviteSettings,
} from "../services/roomService.js";
import {
  createRoomTask,
  deleteRoomTask,
  getRoomTaskById,
  listRoomTasks,
  updateRoomTask,
} from "../services/roomTaskService.js";

export const createRoomHandler = async (req, res, next) => {
  try {
    const room = await createRoom(req.body, req.user);
    res.status(201).json(room);
  } catch (err) {
    next(err);
  }
};

export const listRoomsHandler = async (req, res, next) => {
  try {
    const rooms = await listUserRooms(req.user, req.query);
    res.json(rooms);
  } catch (err) {
    next(err);
  }
};

export const getRoomHandler = async (req, res, next) => {
  try {
    const room = await getRoomDetail(req.params.roomId, req.user);
    res.json(room);
  } catch (err) {
    next(err);
  }
};

export const updateRoomHandler = async (req, res, next) => {
  try {
    const room = await updateRoom(req.params.roomId, req.body, req.user);
    res.json(room);
  } catch (err) {
    next(err);
  }
};

export const deleteRoomHandler = async (req, res, next) => {
  try {
    const result = await deleteRoom(req.params.roomId, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const joinRoomHandler = async (req, res, next) => {
  try {
    const room = await joinRoomByCode(req.body, req.user);
    res.json(room);
  } catch (err) {
    next(err);
  }
};

export const leaveRoomHandler = async (req, res, next) => {
  try {
    const result = await leaveRoom(req.params.roomId, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const regenerateCodeHandler = async (req, res, next) => {
  try {
    const result = await regenerateRoomInviteCode(req.params.roomId, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const updateInviteSettingsHandler = async (req, res, next) => {
  try {
    const result = await updateRoomInviteSettings(
      req.params.roomId,
      req.body,
      req.user
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const getMembersHandler = async (req, res, next) => {
  try {
    const members = await getRoomMembers(req.params.roomId, req.user);
    res.json(members);
  } catch (err) {
    next(err);
  }
};

export const removeMemberHandler = async (req, res, next) => {
  try {
    const result = await removeRoomMember(
      req.params.roomId,
      req.params.userId,
      req.user
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const listRoomTasksHandler = async (req, res, next) => {
  try {
    const result = await listRoomTasks(req.params.roomId, req.query, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const listMyRoomTasksHandler = async (req, res, next) => {
  try {
    const result = await listRoomTasks(
      req.params.roomId,
      { ...req.query, myOnly: true },
      req.user
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const createRoomTaskHandler = async (req, res, next) => {
  try {
    const task = await createRoomTask(req.params.roomId, req.body, req.user);
    res.status(201).json(task);
  } catch (err) {
    next(err);
  }
};

export const getRoomTaskHandler = async (req, res, next) => {
  try {
    const task = await getRoomTaskById(
      req.params.roomId,
      req.params.taskId,
      req.user
    );
    res.json(task);
  } catch (err) {
    next(err);
  }
};

export const updateRoomTaskHandler = async (req, res, next) => {
  try {
    const task = await updateRoomTask(
      req.params.roomId,
      req.params.taskId,
      req.body,
      req.user
    );
    res.json(task);
  } catch (err) {
    next(err);
  }
};

export const deleteRoomTaskHandler = async (req, res, next) => {
  try {
    const result = await deleteRoomTask(
      req.params.roomId,
      req.params.taskId,
      req.user
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
};
