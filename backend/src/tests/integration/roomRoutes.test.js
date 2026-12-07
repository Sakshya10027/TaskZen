import { jest } from "@jest/globals";
import request from "supertest";
import express from "express";
import mongoose from "mongoose";

const mockUser = {
  _id: new mongoose.Types.ObjectId(),
  name: "Test User",
  email: "test@example.com",
  role: "user",
};

jest.unstable_mockModule("../../middleware/authMiddleware.js", () => ({
  authenticate: (req, res, next) => {
    if (req.headers["x-unauth"] === "true") {
      return res.status(401).json({ message: "No token provided" });
    }
    req.user = mockUser;
    next();
  },
  authorize: () => (req, res, next) => next(),
  isAdmin: (req, res, next) => next(),
}));

const { default: roomRoutes } = await import("../../routes/roomRoutes.js");
const { resetJoinRateLimiter } = await import(
  "../../middleware/rateLimitMiddleware.js"
);
const { errorHandler } = await import("../../middleware/errorMiddleware.js");

const app = express();
app.use(express.json());
app.use("/rooms", roomRoutes);
app.use(errorHandler);

describe("Room routes validation & auth", () => {
  beforeEach(() => {
    resetJoinRateLimiter();
  });

  it("rejects unauthenticated requests to /rooms", async () => {
    const res = await request(app).get("/rooms").set("x-unauth", "true");
    expect(res.statusCode).toBe(401);
  });

  it("rejects invalid room creation payload", async () => {
    const res = await request(app)
      .post("/rooms")
      .send({ name: "", icon: "invalid-icon" });
    expect(res.statusCode).toBe(422);
  });

  it("rejects invalid join payload and rate-limits excessive join attempts", async () => {
    const badRes = await request(app).post("/rooms/join").send({ code: "" });
    expect(badRes.statusCode).toBe(422);

    let lastStatus = 0;
    for (let i = 0; i < 13; i += 1) {
      const res = await request(app)
        .post("/rooms/join")
        .set("x-enable-rate-limit", "true")
        .send({ code: "" });
      lastStatus = res.statusCode;
    }
    expect(lastStatus).toBe(429);
  });

  it("rejects invalid room task creation payload", async () => {
    const roomId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post(`/rooms/${roomId}/tasks`)
      .send({ title: "", priority: "urgent" });
    expect(res.statusCode).toBe(422);
  });
});
