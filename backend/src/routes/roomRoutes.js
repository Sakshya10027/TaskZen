import express from "express";
import { body } from "express-validator";
import { authenticate } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { createJoinRateLimiter } from "../middleware/rateLimitMiddleware.js";
import { ROOM_ICONS } from "../models/Room.js";
import {
  createRoomHandler,
  createRoomTaskHandler,
  deleteRoomHandler,
  deleteRoomTaskHandler,
  getMembersHandler,
  getRoomHandler,
  getRoomTaskHandler,
  joinRoomHandler,
  leaveRoomHandler,
  listMyRoomTasksHandler,
  listRoomsHandler,
  listRoomTasksHandler,
  regenerateCodeHandler,
  removeMemberHandler,
  updateInviteSettingsHandler,
  updateRoomHandler,
  updateRoomTaskHandler,
} from "../controllers/roomController.js";

const router = express.Router();
const joinLimiter = createJoinRateLimiter();

router.use(authenticate);

/**
 * @swagger
 * /rooms:
 *   get:
 *     summary: List rooms the authenticated user belongs to
 *     tags: [Rooms]
 *   post:
 *     summary: Create a new collaborative room
 *     tags: [Rooms]
 */
router.get("/", listRoomsHandler);
router.post(
  "/",
  [
    body("name")
      .trim()
      .notEmpty()
      .withMessage("Room name is required")
      .isLength({ max: 80 })
      .withMessage("Room name must be 80 characters or less"),
    body("description")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("Description must be 500 characters or less"),
    body("icon")
      .optional()
      .isIn(ROOM_ICONS)
      .withMessage("Invalid room icon"),
  ],
  validateRequest,
  createRoomHandler
);

/**
 * @swagger
 * /rooms/join:
 *   post:
 *     summary: Join a room using an invitation code
 *     tags: [Rooms]
 */
router.post(
  "/join",
  joinLimiter,
  [
    body("code")
      .trim()
      .notEmpty()
      .withMessage("Invitation code is required")
      .isLength({ min: 4, max: 24 })
      .withMessage("Invalid invitation code format"),
  ],
  validateRequest,
  joinRoomHandler
);

/**
 * @swagger
 * /rooms/{roomId}:
 *   get:
 *     summary: Get room detail and stats
 *     tags: [Rooms]
 *   put:
 *     summary: Update room metadata (owner only)
 *     tags: [Rooms]
 *   delete:
 *     summary: Delete room and associated tasks (owner only)
 *     tags: [Rooms]
 */
router.get("/:roomId", getRoomHandler);
router.put(
  "/:roomId",
  [
    body("name")
      .optional()
      .trim()
      .notEmpty()
      .withMessage("Room name cannot be empty")
      .isLength({ max: 80 }),
    body("description").optional().trim().isLength({ max: 500 }),
    body("icon").optional().isIn(ROOM_ICONS),
  ],
  validateRequest,
  updateRoomHandler
);
router.delete("/:roomId", deleteRoomHandler);

router.post("/:roomId/leave", leaveRoomHandler);
router.post("/:roomId/regenerate-code", regenerateCodeHandler);
router.put(
  "/:roomId/invite-settings",
  [
    body("inviteCodeActive").optional().isBoolean(),
    body("joinMode").optional().isIn(["direct", "approval"]),
  ],
  validateRequest,
  updateInviteSettingsHandler
);

router.get("/:roomId/members", getMembersHandler);
router.delete("/:roomId/members/:userId", removeMemberHandler);

router.get("/:roomId/tasks", listRoomTasksHandler);
router.get("/:roomId/my-tasks", listMyRoomTasksHandler);
router.post(
  "/:roomId/tasks",
  [
    body("title").trim().notEmpty().withMessage("Task title is required"),
    body("assignedTo").notEmpty().withMessage("Assigned member is required"),
    body("priority").optional().isIn(["low", "medium", "high"]),
    body("status").optional().isIn(["todo", "in-progress", "done"]),
  ],
  validateRequest,
  createRoomTaskHandler
);
router.get("/:roomId/tasks/:taskId", getRoomTaskHandler);
router.put(
  "/:roomId/tasks/:taskId",
  [
    body("priority").optional().isIn(["low", "medium", "high"]),
    body("status").optional().isIn(["todo", "in-progress", "done"]),
  ],
  validateRequest,
  updateRoomTaskHandler
);
router.delete("/:roomId/tasks/:taskId", deleteRoomTaskHandler);

export default router;
