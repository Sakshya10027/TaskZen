import mongoose from "mongoose";

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String },
    status: {
      type: String,
      enum: ["todo", "in-progress", "done"],
      default: "todo",
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    startDate: { type: Date },
    dueDate: { type: Date },
    endDate: { type: Date },
    completedAt: { type: Date },
    overdueNotifiedAt: { type: Date },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      default: null,
      index: true,
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    subtasks: [subtaskSchema],
    comments: [commentSchema],
  },
  { timestamps: true }
);

taskSchema.index({ roomId: 1, status: 1 });
taskSchema.index({ roomId: 1, assignedTo: 1 });
taskSchema.index({ assignedTo: 1, roomId: 1 });

export const Task = mongoose.model("Task", taskSchema);
