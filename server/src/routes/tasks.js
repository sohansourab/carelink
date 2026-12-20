import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import Task from "../models/Task.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authorizeParent, requireOwner } from "../middleware/authorizeParent.js";

const router = express.Router();

const DAY_MS = 24 * 60 * 60 * 1000;

const createTaskSchema = z.object({
  title: z.string().trim().min(1),
  type: z.enum(["medicine", "doctor"]),
  dueAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  repeatDaily: z.boolean().optional(),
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
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

router.use(requireAuth);

router.post(
  "/:parentId/tasks",
  authorizeParent,
  requireOwner,
  validate(createTaskSchema),
  async (req, res) => {
    const { title, type, dueAt, repeatDaily } = req.body;

    const task = await Task.create({
      parentId: req.parent._id,
      title,
      type,
      dueAt,
      repeatDaily: repeatDaily ?? false,
      status: "pending",
    });

    res.status(201).json(task);
  }
);

router.get("/:parentId/dashboard", authorizeParent, async (req, res) => {
  const tasks = await Task.find({ parentId: req.parent._id }).sort({ dueAt: 1 });
  const now = new Date();

  const buckets = { upcoming: [], completed: [], missed: [] };

  for (const task of tasks) {
    if (task.status === "completed") {
      buckets.completed.push(task);
    } else if (task.dueAt < now) {
      buckets.missed.push(task);
    } else {
      buckets.upcoming.push(task);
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
    for (const field of ["title", "type", "dueAt", "repeatDaily"]) {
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

    let nextTask = null;

    if (task.repeatDaily) {
      nextTask = await Task.create({
        parentId: task.parentId,
        title: task.title,
        type: task.type,
        dueAt: new Date(task.dueAt.getTime() + DAY_MS),
        status: "pending",
        repeatDaily: true,
      });
    }

    res.json({ task, nextTask });
  }
);

export default router;
