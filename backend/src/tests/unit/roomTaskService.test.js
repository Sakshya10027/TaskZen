import { jest } from "@jest/globals";
import mongoose from "mongoose";

const ownerId = new mongoose.Types.ObjectId();
const memberA = new mongoose.Types.ObjectId();
const memberB = new mongoose.Types.ObjectId();
const outsiderId = new mongoose.Types.ObjectId();
const roomId = new mongoose.Types.ObjectId();
const taskId = new mongoose.Types.ObjectId();

const mockGetRoomForMember = jest.fn();
const mockRequireRoomOwner = jest.fn((room, userId) => {
  if (room.owner.toString() !== userId.toString()) {
    const err = new Error("Forbidden");
    err.statusCode = 403;
    throw err;
  }
});
const mockIsRoomMember = jest.fn((room, userId) =>
  room.members.some((m) => m.userId.toString() === userId.toString())
);

const mockTaskModel = {
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
};

const mockUserModel = {
  findById: jest.fn(),
};

const mockCreateRoomNotification = jest.fn();
const mockEmitToUser = jest.fn();

jest.unstable_mockModule("../../models/Task.js", () => ({
  Task: mockTaskModel,
}));

jest.unstable_mockModule("../../models/User.js", () => ({
  User: mockUserModel,
}));

jest.unstable_mockModule("../../models/Room.js", () => ({
  ROOM_ROLES: { OWNER: "OWNER", MEMBER: "MEMBER" },
}));

jest.unstable_mockModule("../../services/roomService.js", () => ({
  assertValidObjectId: (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const err = new Error("Invalid ID");
      err.statusCode = 400;
      throw err;
    }
  },
  getRoomForMember: mockGetRoomForMember,
  requireRoomOwner: mockRequireRoomOwner,
  isRoomMember: mockIsRoomMember,
}));

jest.unstable_mockModule("../../services/notificationService.js", () => ({
  createRoomNotification: mockCreateRoomNotification,
}));

jest.unstable_mockModule("../../utils/socket.js", () => ({
  emitToUser: mockEmitToUser,
}));

const {
  createRoomTask,
  getRoomTaskById,
  updateRoomTask,
  deleteRoomTask,
  listRoomTasks,
} = await import("../../services/roomTaskService.js");

const roomFixture = {
  _id: roomId,
  name: "Engineering",
  owner: ownerId,
  members: [
    { userId: ownerId, role: "OWNER" },
    { userId: memberA, role: "MEMBER" },
    { userId: memberB, role: "MEMBER" },
  ],
};

describe("roomTaskService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("allows owner to create assigned task and blocks non-owner or non-member assignment", async () => {
    mockGetRoomForMember.mockResolvedValue({
      room: roomFixture,
      membership: { userId: memberA, role: "MEMBER" },
    });
    await expect(
      createRoomTask(
        roomId,
        { title: "Hack", assignedTo: memberA },
        { _id: memberA, name: "A" }
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    mockGetRoomForMember.mockResolvedValue({
      room: roomFixture,
      membership: { userId: ownerId, role: "OWNER" },
    });
    await expect(
      createRoomTask(
        roomId,
        { title: "Outsider task", assignedTo: outsiderId },
        { _id: ownerId, name: "Owner" }
      )
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      createRoomTask(
        roomId,
        {
          title: "Bad dates",
          assignedTo: memberA,
          startDate: "2026-12-10T12:00:00Z",
          endDate: "2026-12-10T10:00:00Z",
        },
        { _id: ownerId, name: "Owner" }
      )
    ).rejects.toMatchObject({ statusCode: 400 });

    const created = {
      _id: taskId,
      title: "Ship API",
      priority: "high",
      status: "todo",
      roomId,
      createdBy: ownerId,
      assignedTo: memberA,
    };
    mockTaskModel.create.mockResolvedValue(created);
    mockTaskModel.findById.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        ...created,
        assignedTo: { _id: memberA, name: "Alice" },
      }),
    });

    const task = await createRoomTask(
      roomId,
      { title: "Ship API", assignedTo: memberA, priority: "high" },
      { _id: ownerId, name: "Owner" }
    );

    expect(task.title).toBe("Ship API");
    expect(mockCreateRoomNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: "TASK_ASSIGNED", userId: memberA })
    );
    expect(mockEmitToUser).toHaveBeenCalledWith(
      memberA,
      "task:created",
      expect.any(Object)
    );
  });

  it("restricts member task visibility and modifications strictly to own status updates", async () => {
    mockGetRoomForMember.mockResolvedValue({
      room: roomFixture,
      membership: { userId: memberB, role: "MEMBER" },
    });
    mockTaskModel.findOne.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: taskId,
        roomId,
        assignedTo: { _id: memberA, name: "Alice" },
      }),
    });

    await expect(
      getRoomTaskById(roomId, taskId, { _id: memberB })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Member A cannot edit title/priority or delete task
    mockGetRoomForMember.mockResolvedValue({
      room: roomFixture,
      membership: { userId: memberA, role: "MEMBER" },
    });
    mockTaskModel.findOne.mockResolvedValue({
      _id: taskId,
      roomId,
      status: "todo",
      priority: "high",
      assignedTo: memberA,
    });

    await expect(
      updateRoomTask(
        roomId,
        taskId,
        { title: "Tampered title", status: "done" },
        { _id: memberA, name: "Alice" }
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      deleteRoomTask(roomId, taskId, { _id: memberA })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Member A CAN complete their assigned task, earning XP and notifying owner
    const userDoc = { _id: memberA, xp: 20, save: jest.fn() };
    mockUserModel.findById.mockResolvedValue(userDoc);
    mockTaskModel.findByIdAndUpdate.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: taskId,
        title: "Ship API",
        priority: "high",
        status: "done",
        roomId,
        assignedTo: { _id: memberA, name: "Alice" },
      }),
    });

    const completed = await updateRoomTask(
      roomId,
      taskId,
      { status: "done" },
      { _id: memberA, name: "Alice" }
    );
    expect(completed.status).toBe("done");
    expect(userDoc.xp).toBe(70); // 20 + 50 high priority XP
    expect(mockCreateRoomNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "ROOM_TASK_COMPLETED",
        userId: ownerId,
      })
    );
  });

  it("scopes listRoomTasks for members to assigned tasks only and supports owner reassignment", async () => {
    mockGetRoomForMember.mockResolvedValue({
      room: roomFixture,
      membership: { userId: memberA, role: "MEMBER" },
    });
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    mockTaskModel.find.mockReturnValue(chain);
    mockTaskModel.countDocuments.mockResolvedValue(0);

    await listRoomTasks(roomId, {}, { _id: memberA });
    expect(mockTaskModel.find).toHaveBeenCalledWith(
      expect.objectContaining({ roomId, assignedTo: memberA })
    );

    // Owner reassigns task from A to B
    mockGetRoomForMember.mockResolvedValue({
      room: roomFixture,
      membership: { userId: ownerId, role: "OWNER" },
    });
    mockTaskModel.findOne.mockResolvedValue({
      _id: taskId,
      title: "Ship API",
      roomId,
      status: "todo",
      priority: "medium",
      assignedTo: memberA,
    });
    mockTaskModel.findByIdAndUpdate.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: taskId,
        title: "Ship API",
        roomId,
        status: "todo",
        priority: "medium",
        assignedTo: { _id: memberB, name: "Bob" },
      }),
    });

    await updateRoomTask(
      roomId,
      taskId,
      { assignedTo: memberB },
      { _id: ownerId, name: "Owner" }
    );
    expect(mockCreateRoomNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "TASK_REASSIGNED",
        userId: memberB.toString(),
      })
    );
    expect(mockEmitToUser).toHaveBeenCalledWith(
      memberA.toString(),
      "task:deleted",
      { id: taskId.toString() }
    );
  });
});
