let ioInstance = null;

export const setIO = (io) => {
  ioInstance = io;
};

export const getIO = () => {
  if (!ioInstance) {
    throw new Error("Socket.io not initialized");
  }
  return ioInstance;
};

export const getOptionalIO = () => ioInstance;

export const roomChannel = (roomId) => `room:${roomId.toString()}`;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(userId.toString()).emit(event, payload);
};

export const emitToRoom = (roomId, event, payload) => {
  if (!ioInstance || !roomId) return;
  ioInstance.to(roomChannel(roomId)).emit(event, payload);
};

export const joinUserSocketsToRoom = (userId, roomId) => {
  if (!ioInstance || !userId || !roomId) return;
  ioInstance.in(userId.toString()).socketsJoin(roomChannel(roomId));
};

export const removeUserSocketsFromRoom = (userId, roomId) => {
  if (!ioInstance || !userId || !roomId) return;
  ioInstance.in(userId.toString()).socketsLeave(roomChannel(roomId));
};

export const evictRoomChannel = (roomId) => {
  if (!ioInstance || !roomId) return;
  ioInstance.socketsLeave(roomChannel(roomId));
};
