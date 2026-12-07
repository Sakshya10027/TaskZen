import { jest } from "@jest/globals";
import mongoose from "mongoose";

const ownerId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const outsiderId = new mongoose.Types.ObjectId();
const roomId = new mongoose.Types.ObjectId();

const mockRoomSave = jest.fn();

const mockRoomModel = {
  exists: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
  findByIdAndDelete: jest.fn(),
};

const mockTaskModel = {
  aggregate: jest.fn(),
  updateMany: jest.fn(),
  find: jest.fn(),
  deleteMany: jest.fn(),
};

const mockNotificationModel = {
  deleteMany: jest.fn(),
};

const mockCreateRoomNotification = jest.fn();
const mockEmitToRoom = jest.fn();
const mockEmitToUser = jest.fn();
const mockEvictRoomChannel = jest.fn();
const mockJoinSockets = jest.fn();
const mockRemoveSockets = jest.fn();

jest.unstable_mockModule("../../models/Room.js", () => ({
  ROOM_ROLES: { OWNER: "OWNER", MEMBER: "MEMBER" },
  ROOM_ICONS: ["layers", "briefcase", "code", "compass", "folder", "target", "terminal", "calendar"],
  Room: mockRoomModel,
}));

jest.unstable_mockModule("../../models/Task.js", () => ({
  Task: mockTaskModel,
}));

jest.unstable_mockModule("../../models/Notification.js", () => ({
  Notification: mockNotificationModel,
}));

jest.unstable_mockModule("../../services/notificationService.js", () => ({
  createRoomNotification: mockCreateRoomNotification,
  createNotificationForTaskEvent: jest.fn(),
}));

jest.unstable_mockModule("../../utils/socket.js", () => ({
  emitToRoom: mockEmitToRoom,
  emitToUser: mockEmitToUser,
  evictRoomChannel: mockEvictRoomChannel,
  joinUserSocketsToRoom: mockJoinSockets,
  removeUserSocketsFromRoom: mockRemoveSockets,
  roomChannel: (id) => `room:${id}`,
}));

const {
  createRoom,
  joinRoomByCode,
  regenerateRoomInviteCode,
  updateRoomInviteSettings,
  leaveRoom,
  removeRoomMember,
  deleteRoom,
  getRoomDetail,
} = await import("../../services/roomService.js");

const makeQueryChain = (value) => ({
  populate: jest.fn().mockReturnThis(),
  select: jest.fn().mockResolvedValue(value),
  then: (resolve) => resolve(value),
});

describe("roomService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates a room with unique invite code and OWNER membership", async () => {
    mockRoomModel.exists.mockResolvedValue(null);
    const createdDoc = {
      _id: roomId,
      name: "Launch Team",
      description: "Q4 prep",
      icon: "layers",
      owner: ownerId,
      members: [{ userId: ownerId, role: "OWNER" }],
      inviteCode: "ABCD1234",
      inviteCodeActive: true,
    };
    mockRoomModel.create.mockResolvedValue(createdDoc);
    mockRoomModel.findById.mockReturnValue({
      populate: jest.fn().mockReturnValue({
        populate: jest.fn().mockResolvedValue({
          ...createdDoc,
          owner: { _id: ownerId, name: "Owner", email: "o@test.com" },
        }),
      }),
    });

    const result = await createRoom(
      { name: "Launch Team", description: "Q4 prep", icon: "layers" },
      { _id: ownerId, name: "Owner" }
    );

    expect(mockRoomModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Launch Team",
        owner: ownerId,
        inviteCodeActive: true,
        members: [
          expect.objectContaining({ userId: ownerId, role: "OWNER" }),
        ],
      })
    );
    expect(mockJoinSockets).toHaveBeenCalledWith(ownerId, roomId);
    expect(result.myRole).toBe("OWNER");
    expect(result.inviteCode).toBe("ABCD1234");
  });

  it("joins a room with a valid active code and rejects invalid/disabled/duplicate joins", async () => {
    mockRoomModel.findOne.mockResolvedValue(null);
    await expect(
      joinRoomByCode({ code: "BADCODE1" }, { _id: memberId, name: "Member" })
    ).rejects.toMatchObject({ statusCode: 404 });

    mockRoomModel.findOne.mockResolvedValue({
      _id: roomId,
      name: "Room",
      inviteCodeActive: false,
      members: [{ userId: ownerId, role: "OWNER" }],
    });
    await expect(
      joinRoomByCode({ code: "DISABLED" }, { _id: memberId, name: "Member" })
    ).rejects.toMatchObject({ statusCode: 403 });

    mockRoomModel.findOne.mockResolvedValue({
      _id: roomId,
      name: "Room",
      inviteCodeActive: true,
      members: [
        { userId: ownerId, role: "OWNER" },
        { userId: memberId, role: "MEMBER" },
      ],
    });
    await expect(
      joinRoomByCode({ code: "DUPLICATE" }, { _id: memberId, name: "Member" })
    ).rejects.toMatchObject({ statusCode: 409 });

    const joinableRoom = {
      _id: roomId,
      name: "Room",
      owner: ownerId,
      inviteCodeActive: true,
      members: [{ userId: ownerId, role: "OWNER" }],
      save: mockRoomSave.mockResolvedValue(true),
    };
    mockRoomModel.findOne.mockResolvedValue(joinableRoom);
    mockRoomModel.findById.mockReturnValue(
      makeQueryChain({
        ...joinableRoom,
        owner: { _id: ownerId, name: "Owner", email: "o@test.com" },
        members: [
          { userId: { _id: ownerId, name: "Owner", email: "o@test.com" }, role: "OWNER" },
          { userId: { _id: memberId, name: "Member", email: "m@test.com" }, role: "MEMBER" },
        ],
      })
    );
    mockTaskModel.aggregate.mockResolvedValue([]);

    const joined = await joinRoomByCode(
      { code: "valid123" },
      { _id: memberId, name: "Member", email: "m@test.com" }
    );
    expect(mockRoomSave).toHaveBeenCalled();
    expect(mockJoinSockets).toHaveBeenCalledWith(memberId, roomId);
    expect(mockCreateRoomNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: "ROOM_JOINED", userId: ownerId })
    );
    expect(joined.myRole).toBe("MEMBER");
    expect(joined.inviteCode).toBeUndefined();
  });

  it("enforces owner-only code regeneration, invite toggle, member removal, and room deletion", async () => {
    const roomDoc = {
      _id: roomId,
      name: "Alpha",
      owner: ownerId,
      inviteCode: "OLDCODE1",
      inviteCodeActive: true,
      members: [
        { userId: ownerId, role: "OWNER" },
        { userId: memberId, role: "MEMBER" },
      ],
      save: mockRoomSave.mockResolvedValue(true),
    };
    mockRoomModel.findById
      .mockReturnValueOnce(makeQueryChain(roomDoc))
      .mockResolvedValue(roomDoc);

    // Non-member rejected
    await expect(
      getRoomDetail(roomId, { _id: outsiderId })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Non-owner cannot regenerate code, toggle invites, remove member, or delete room
    await expect(
      regenerateRoomInviteCode(roomId, { _id: memberId })
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      updateRoomInviteSettings(roomId, { inviteCodeActive: false }, { _id: memberId })
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      removeRoomMember(roomId, ownerId, { _id: memberId })
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      deleteRoom(roomId, { _id: memberId })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Owner cannot remove self or leave room
    await expect(
      removeRoomMember(roomId, ownerId, { _id: ownerId })
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      leaveRoom(roomId, { _id: ownerId })
    ).rejects.toMatchObject({ statusCode: 400 });

    // Owner regenerates code & toggles invite settings
    mockRoomModel.exists.mockResolvedValue(null);
    const regen = await regenerateRoomInviteCode(roomId, { _id: ownerId });
    expect(regen.inviteCode).not.toBe("OLDCODE1");

    const toggled = await updateRoomInviteSettings(
      roomId,
      { inviteCodeActive: false },
      { _id: ownerId }
    );
    expect(toggled.inviteCodeActive).toBe(false);

    // Owner removes member
    await removeRoomMember(roomId, memberId, { _id: ownerId, name: "Owner" });
    expect(mockTaskModel.updateMany).toHaveBeenCalled();
    expect(mockRemoveSockets).toHaveBeenCalledWith(memberId, roomId);
    expect(mockCreateRoomNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: "ROOM_MEMBER_REMOVED", userId: memberId })
    );

    // Member can leave when in room
    roomDoc.members.push({ userId: memberId, role: "MEMBER" });
    await leaveRoom(roomId, { _id: memberId });
    expect(mockRemoveSockets).toHaveBeenCalledWith(memberId, roomId);

    // Owner deletes room safely
    mockTaskModel.find.mockReturnValue({
      select: jest.fn().mockResolvedValue([]),
    });
    await deleteRoom(roomId, { _id: ownerId });
    expect(mockTaskModel.deleteMany).toHaveBeenCalledWith({ roomId });
    expect(mockNotificationModel.deleteMany).toHaveBeenCalledWith({ room: roomId });
    expect(mockRoomModel.findByIdAndDelete).toHaveBeenCalledWith(roomId);
    expect(mockEvictRoomChannel).toHaveBeenCalledWith(roomId);
  });
});
