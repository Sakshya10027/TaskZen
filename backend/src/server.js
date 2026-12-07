import "dotenv/config.js";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import http from "http";
import { Server } from "socket.io";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";
import { setIO } from "./utils/socket.js";
import { initSockets } from "./sockets/index.js";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./docs/swagger.js";
import path from "path";
import { startOverdueChecker } from "./jobs/overdueChecker.js";

const app = express();

const normalizeOrigin = (u) => {
  try {
    const url = new URL(u);
    return url.origin;
  } catch {
    return (u || "").replace(/\/+$/, "");
  }
};

const ORIGINS = (process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)
  .map(normalizeOrigin);

app.use(
  cors({
    origin: ORIGINS.length ? ORIGINS : true,
    credentials: true,
  })
);
app.use(express.json());
app.use(morgan("dev"));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/", (req, res) => res.json({ status: "OK" }));

app.use("/auth", authRoutes);
app.use("/tasks", taskRoutes);
app.use("/notifications", notificationRoutes);
app.use("/rooms", roomRoutes);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ORIGINS.length ? ORIGINS : true,
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

setIO(io);
initSockets(io);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  startOverdueChecker();
});
