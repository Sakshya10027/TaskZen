import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Room } from "../models/Room.js";
import { roomChannel } from "../utils/socket.js";

export const initSockets = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No token"));
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      const user = await User.findById(decoded.sub);
      if (!user) return next(new Error("User not found"));
      socket.user = { id: user._id.toString(), role: user.role };
      next();
    } catch (err) {
      next(new Error("Unauthorized"));
    }
  });

    io.on("connection", async (socket) => {
      const userId = socket.user.id;
      socket.join(userId);

      try {
        const userRooms = await Room.find({ "members.userId": userId }).select("_id");
        for (const r of userRooms) {
          socket.join(roomChannel(r._id));
        }
      } catch (err) {
        console.error("Failed to join room channels:", err.message);
      }

      socket.on("room:join", async (roomId, ack) => {
        try {
          if (!roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
            if (typeof ack === "function") ack({ ok: false, error: "Invalid room ID" });
            return;
          }
          const isMember = await Room.exists({
            _id: roomId,
            "members.userId": userId,
          });
          if (!isMember) {
            if (typeof ack === "function") ack({ ok: false, error: "Forbidden" });
            return;
          }
          socket.join(roomChannel(roomId));
          if (typeof ack === "function") ack({ ok: true });
        } catch (err) {
          if (typeof ack === "function") ack({ ok: false, error: "Join failed" });
        }
      });

      socket.on("room:leave", (roomId, ack) => {
        if (roomId && mongoose.Types.ObjectId.isValid(roomId)) {
          socket.leave(roomChannel(roomId));
        }
        if (typeof ack === "function") ack({ ok: true });
      });

      socket.on("disconnect", () => {
        // Socket.IO cleans up room memberships automatically on disconnect
      });
    });
  };
