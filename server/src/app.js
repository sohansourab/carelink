import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.js";
import parentRoutes from "./routes/parents.js";
import taskRoutes from "./routes/tasks.js";
import noteRoutes from "./routes/notes.js";
import adherenceRoutes from "./routes/adherence.js";
import inviteRoutes from "./routes/invites.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

function normalizeOrigin(origin) {
  return origin.trim().replace(/\/+$/, "");
}

const allowedOrigins = [
  ...new Set(
    (process.env.CLIENT_ORIGIN || "http://localhost:5173")
      .split(",")
      .map(normalizeOrigin)
      .filter(Boolean)
  ),
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "carelink-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/parents", parentRoutes);
app.use("/api/parents", taskRoutes);
app.use("/api/parents", noteRoutes);
app.use("/api/parents", adherenceRoutes);
app.use("/api/invites", inviteRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use(errorHandler);

export default app;
