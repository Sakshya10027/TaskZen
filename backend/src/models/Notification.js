import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "task_created",
        "task_assigned",
        "task_updated",
        "task_completed",
        "task_deleted",
        "comment_added",
        "task_overdue",
        "ROOM_INVITATION",
        "ROOM_JOINED",
        "TASK_ASSIGNED",
        "TASK_REASSIGNED",
        "ROOM_TASK_UPDATED",
        "ROOM_TASK_COMPLETED",
        "ROOM_MEMBER_REMOVED",
      ],
      required: true,
    },
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", default: null },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    metadata: { type: Object },
  },
  { timestamps: true }
);

export const Notification = mongoose.model("Notification", notificationSchema);
