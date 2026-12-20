import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import CareNote from "../models/CareNote.js";
import Task from "../models/Task.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authorizeParent, requireOwner } from "../middleware/authorizeParent.js";
import { nextDailyDueAt } from "../utils/schedule.js";

const router = express.Router();

const createTaskSchema = z.object({
  title: z.string().trim().min(1),
  type: z.enum(["medicine", "doctor"]),
  dueAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  repeatDaily: z.boolean().optional(),
  pillCount: z.number().int().min(0).optional(),
  refillThreshold: z.number().int().min(0).optional(),
});

const completeTaskSchema = z.object({
  note: z.string().optional(),
});

const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    type: z.enum(["medicine", "doctor"]).optional(),
    dueAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)).optional(),
    repeatDaily: z.boolean().optional(),
    pillCount: z.number().int().min(0).optional(),
    refillThreshold: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

const snoozeTaskSchema = z.object({
  minutes: z.union([z.literal(30), z.literal(60)]).optional(),
  reason: z.string().trim().max(500).optional(),
});

router.use(requireAuth);

router.post(
  "/:parentId/tasks",
  authorizeParent,
  requireOwner,
  validate(createTaskSchema),
  async (req, res) => {
    const { title, type, dueAt, repeatDaily, pillCount, refillThreshold } =
      req.body;

    const task = await Task.create({
      parentId: req.parent._id,
      title,
      type,
      dueAt,
      repeatDaily: repeatDaily ?? false,
      pillCount,
      refillThreshold,
      status: "pending",
    });

    res.status(201).json(task);
  }
);

router.get("/:parentId/dashboard", authorizeParent, async (req, res) => {
  const tasks = await Task.find({ parentId: req.parent._id }).sort({ dueAt: 1 });
  const now = new Date();

  const buckets = { upcoming: [], completed: [], missed: [] };

  function serializeTask(task) {
    const obj = task.toObject();
    obj.lowStock =
      typeof obj.pillCount === "number" &&
      typeof obj.refillThreshold === "number" &&
      obj.pillCount <= obj.refillThreshold;
    return obj;
  }

  for (const task of tasks) {
    if (task.status === "completed") {
      buckets.completed.push(serializeTask(task));
    } else if (task.dueAt < now) {
      buckets.missed.push(serializeTask(task));
    } else {
      buckets.upcoming.push(serializeTask(task));
    }
  }

  res.json({
    parent: req.parent,
    counts: {
      upcoming: buckets.upcoming.length,
      completed: buckets.completed.length,
      missed: buckets.missed.length,
    },
    tasks: buckets,
  });
});

router.patch(
  "/:parentId/tasks/:taskId",
  authorizeParent,
  requireOwner,
  validate(updateTaskSchema),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) {
      return res.status(400).json({ error: "Invalid task id" });
    }

    const update = {};
    for (const field of [
      "title",
      "type",
      "dueAt",
      "repeatDaily",
      "pillCount",
      "refillThreshold",
    ]) {
      if (req.body[field] !== undefined) update[field] = req.body[field];
    }

    const task = await Task.findOneAndUpdate(
      { _id: req.params.taskId, parentId: req.parent._id },
      { $set: update },
      { returnDocument: "after" }
    );

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    res.json(task);
  }
);

router.delete(
  "/:parentId/tasks/:taskId",
  authorizeParent,
  requireOwner,
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) {
      return res.status(400).json({ error: "Invalid task id" });
    }

    const task = await Task.findOneAndDelete({
      _id: req.params.taskId,
      parentId: req.parent._id,
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    res.json({ success: true, taskId: task._id });
  }
);

router.patch(
  "/:parentId/tasks/:taskId/snooze",
  authorizeParent,
  validate(snoozeTaskSchema),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) {
      return res.status(400).json({ error: "Invalid task id" });
    }

    const existing = await Task.findOne({
      _id: req.params.taskId,
      parentId: req.parent._id,
    });

    if (!existing) {
      return res.status(404).json({ error: "Task not found" });
    }

    if (existing.status !== "pending") {
      return res.status(400).json({ error: "Only pending tasks can be snoozed" });
    }

    const minutes = req.body.minutes ?? 30;
    const reason = req.body.reason || "";
    const snoozed = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        parentId: req.parent._id,
        status: "pending",
      },
      {
        $set: {
          dueAt: new Date(existing.dueAt.getTime() + minutes * 60 * 1000),
        },
      },
      { returnDocument: "after" }
    );

    if (!snoozed) {
      return res.status(409).json({ error: "Task is no longer pending" });
    }

    const note = await CareNote.create({
      parentId: req.parent._id,
      authorId: req.user.id,
      body: `${req.user.name} (${req.user.role}) snoozed "${
        existing.title
      }" for ${minutes} minutes.${reason ? ` Reason: ${reason}` : ""}`,
    });
    await note.populate("authorId", "name role");

    res.json({ task: snoozed, note });
  }
);

router.patch(
  "/:parentId/tasks/:taskId/complete",
  authorizeParent,
  validate(completeTaskSchema),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) {
      return res.status(400).json({ error: "Invalid task id" });
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: req.params.taskId,
        parentId: req.parent._id,
        status: "pending",
      },
      {
        $set: {
          status: "completed",
          completedAt: new Date(),
          completedBy: req.user.id,
          completionNote: req.body.note?.trim() || "",
        },
      },
      { returnDocument: "after" }
    );

    if (!task) {
      const existing = await Task.findOne({
        _id: req.params.taskId,
        parentId: req.parent._id,
      });

      if (!existing) {
        return res.status(404).json({ error: "Task not found" });
      }

      return res.json({ task: existing, nextTask: null });
    }

    let updatedTask = task;
    let nextTask = null;

    if (task.repeatDaily) {
      const nextTaskData = {
        parentId: task.parentId,
        title: task.title,
        type: task.type,
        dueAt: nextDailyDueAt(task.dueAt, req.parent.timezone),
        status: "pending",
        repeatDaily: true,
      };

      if (task.pillCount !== undefined && task.pillCount !== null) {
        nextTaskData.pillCount =
          task.type === "medicine"
            ? Math.max(0, task.pillCount - 1)
            : task.pillCount;
      }
      if (task.refillThreshold !== undefined && task.refillThreshold !== null) {
        nextTaskData.refillThreshold = task.refillThreshold;
      }

      nextTask = await Task.create(nextTaskData);
    } else if (
      task.type === "medicine" &&
      typeof task.pillCount === "number" &&
      task.pillCount > 0
    ) {
      const decremented = await Task.findOneAndUpdate(
        {
          _id: task._id,
          parentId: task.parentId,
          pillCount: { $gt: 0 },
        },
        { $inc: { pillCount: -1 } },
        { returnDocument: "after" }
      );
      if (decremented) updatedTask = decremented;
    }

    res.json({ task: updatedTask, nextTask });
  }
);

export default router;
