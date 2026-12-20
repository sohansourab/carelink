import express from "express";
import { z } from "zod";
import Task from "../models/Task.js";
import { requireAuth } from "../middleware/auth.js";
import { authorizeParent } from "../middleware/authorizeParent.js";
import { getDateKeyInTimeZone } from "../utils/schedule.js";

const router = express.Router();

const adherenceQuerySchema = z.object({
  days: z
    .coerce
    .number()
    .int()
    .refine((value) => value === 7 || value === 30, {
      message: "days must be 7 or 30",
    })
    .optional(),
});

router.use(requireAuth);

router.get("/:parentId/adherence", authorizeParent, async (req, res) => {
  const parsed = adherenceQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    const details = parsed.error.issues.map(({ path, message }) => ({
      path: path.join("."),
      message,
    }));
    return res.status(400).json({ error: "Validation failed", details });
  }

  const days = parsed.data.days ?? 7;
  const timezone = req.parent.timezone || "UTC";
  const now = new Date();
  const todayKey = getDateKeyInTimeZone(now, timezone);
  const [todayYear, todayMonth, todayDay] = todayKey.split("-").map(Number);

  const daily = [];
  const buckets = new Map();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dayDate = new Date(
      Date.UTC(todayYear, todayMonth - 1, todayDay - offset)
    );
    const date = dayDate.toISOString().slice(0, 10);
    const bucket = { date, completed: 0, missed: 0, total: 0 };
    buckets.set(date, bucket);
    daily.push(bucket);
  }

  const tasks = await Task.find({ parentId: req.parent._id });

  for (const task of tasks) {
    const date = getDateKeyInTimeZone(task.dueAt, timezone);
    const bucket = buckets.get(date);
    if (!bucket) continue;

    if (task.status === "completed") {
      bucket.completed += 1;
      bucket.total += 1;
    } else if (task.status === "pending" && task.dueAt < now) {
      bucket.missed += 1;
      bucket.total += 1;
    }
  }

  const completed = daily.reduce((sum, day) => sum + day.completed, 0);
  const missed = daily.reduce((sum, day) => sum + day.missed, 0);
  const total = completed + missed;
  const completionRate = total > 0 ? Number((completed / total).toFixed(4)) : 0;

  res.json({
    parentId: req.parent._id,
    timezone,
    days,
    startDate: daily[0]?.date || todayKey,
    endDate: todayKey,
    completionRate,
    completionPercentage: Math.round(completionRate * 100),
    totals: { completed, missed, total },
    daily,
  });
});

export default router;
