import { jest } from "@jest/globals";
import mongoose from "mongoose";

const ownerId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const otherMemberId = new mongoose.Types.ObjectId();
const roomId = new mongoose.Types.ObjectId();
const taskId = new mongoose.Types.ObjectId();

const mockTaskModel = {
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
};

const mockRoomModel = {
  findById: jest.fn(),
};

const mockUserModel = {
  findById: jest.fn(),
};

const mockGetRoomForMember = jest.fn();
const mockEmitToUser = jest.fn();
const mockCreateRoomNotification = jest.fn();

jest.unstable_mockModule("../../models/Task.js", () => ({
  Task: mockTaskModel,
}));

jest.unstable_mockModule("../../models/Room.js", () => ({
  ROOM_ROLES: { OWNER: "OWNER", MEMBER: "MEMBER" },
  Room: mockRoomModel,
}));

jest.unstable_mockModule("../../models/User.js", () => ({
  User: mockUserModel,
}));

jest.unstable_mockModule("../../services/roomService.js", () => ({
  getRoomForMember: mockGetRoomForMember,
  isRoomMember: (room, uid) =>
    room.members.some((m) => m.userId.toString() === uid.toString()),
}));

jest.unstable_mockModule("../../services/notificationService.js", () => ({
  createNotificationForTaskEvent: jest.fn(),
  createRoomNotification: mockCreateRoomNotification,
}));

jest.unstable_mockModule("../../utils/socket.js", () => ({
  emitToUser: mockEmitToUser,
}));

const { listTasks, getTaskById, updateTask, deleteTask } = await import(
  "../../services/taskService.js"
);

describe("taskService - personal & room integration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("filters personal vs room tasks by scope", async () => {
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockResolvedValue([]),
    };
    mockTaskModel.find.mockReturnValue(chain);

    await listTasks({ scope: "personal" }, { _id: memberId });
    expect(mockTaskModel.find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        $and: expect.arrayContaining([
          { $or: [{ roomId: null }, { roomId: { $exists: false } }] },
        ]),
      })
    );

    await listTasks({ scope: "room" }, { _id: memberId });
    expect(mockTaskModel.find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        roomId: { $ne: null },
        assignedTo: memberId,
      })
    );
  });

  it("enforces room member permissions through /tasks/:id endpoints (IDOR guard)", async () => {
    const roomDoc = {
      _id: roomId,
      name: "Core",
      owner: ownerId,
      members: [
        { userId: ownerId, role: "OWNER" },
        { userId: memberId, role: "MEMBER" },
        { userId: otherMemberId, role: "MEMBER" },
      ],
    };

    mockTaskModel.findById.mockResolvedValue({
      _id: taskId,
      title: "Room task",
      roomId,
      status: "todo",
      priority: "medium",
      createdBy: ownerId,
      assignedTo: memberId,
    });

    // Other member cannot read someone else's room task
    mockGetRoomForMember.mockResolvedValue({
      room: roomDoc,
      membership: { userId: otherMemberId, role: "MEMBER" },
    });
    await expect(
      getTaskById(taskId, { _id: otherMemberId })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Assigned member cannot edit title or delete room task
    mockGetRoomForMember.mockResolvedValue({
      room: roomDoc,
      membership: { userId: memberId, role: "MEMBER" },
    });
    await expect(
      updateTask(taskId, { title: "Tamper" }, { _id: memberId, name: "Member" })
    ).rejects.toMatchObject({ statusCode: 403 });

    mockRoomModel.findById.mockResolvedValue(roomDoc);
    await expect(
      deleteTask(taskId, { _id: memberId })
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
