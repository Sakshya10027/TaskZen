import mongoose from "mongoose";

export const ROOM_ROLES = {
  OWNER: "OWNER",
  MEMBER: "MEMBER",
};

export const ROOM_ICONS = [
  "layers",
  "briefcase",
  "code",
  "compass",
  "folder",
  "target",
  "terminal",
  "calendar",
];

const roomMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: [ROOM_ROLES.OWNER, ROOM_ROLES.MEMBER],
      required: true,
      default: ROOM_ROLES.MEMBER,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    icon: {
      type: String,
      enum: ROOM_ICONS,
      default: "layers",
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    members: {
      type: [roomMemberSchema],
      default: [],
    },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    inviteCodeActive: {
      type: Boolean,
      default: true,
    },
    settings: {
      joinMode: {
        type: String,
        enum: ["direct", "approval"],
        default: "direct",
      },
    },
  },
  { timestamps: true }
);

roomSchema.index({ "members.userId": 1 });

roomSchema.pre("validate", function (next) {
  const seen = new Set();
  const deduped = [];
  for (const member of this.members || []) {
    if (!member?.userId) continue;
    const idStr = member.userId.toString();
    if (seen.has(idStr)) continue;
    seen.add(idStr);
    deduped.push(member);
  }
  const ownerId = this.owner?.toString();
  if (ownerId && !seen.has(ownerId)) {
    deduped.unshift({
      userId: this.owner,
      role: ROOM_ROLES.OWNER,
      joinedAt: new Date(),
    });
  }
  this.members = deduped;
  next();
});

export const Room = mongoose.model("Room", roomSchema);
