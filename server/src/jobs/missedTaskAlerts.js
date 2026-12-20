import path from "node:path";
import { pathToFileURL } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Task from "../models/Task.js";
import { connectDB } from "../config/db.js";

function formatTask(task) {
  return {
    id: task._id.toString(),
    title: task.title,
    type: task.type,
    dueAt: task.dueAt.toISOString(),
    repeatDaily: Boolean(task.repeatDaily),
    ...(task.pillCount !== undefined && task.pillCount !== null
      ? { pillCount: task.pillCount }
      : {}),
    ...(task.refillThreshold !== undefined && task.refillThreshold !== null
      ? { refillThreshold: task.refillThreshold }
      : {}),
  };
}

export async function defaultNotifier(alert) {
  const summary = `${alert.taskCount} overdue task(s) for ${alert.parentName}: ${alert.tasks
    .map((task) => `${task.title} (due ${task.dueAt})`)
    .join(", ")}`;

  console.log(`[missedTaskAlerts] ${summary}`);

  const webhookUrl = process.env.ALERT_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(alert),
      });
      if (!response.ok) {
        console.warn(
          `[missedTaskAlerts] Webhook responded with status ${response.status}`
        );
      }
    } catch (err) {
      console.warn(`[missedTaskAlerts] Webhook failed: ${err.message}`);
    }
  }

  if (process.env.SMTP_HOST && process.env.ALERT_EMAIL_TO) {
    try {
      const nodemailerModule = await import("nodemailer");
      const nodemailer = nodemailerModule.default || nodemailerModule;
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });

      await transporter.sendMail({
        from: process.env.ALERT_EMAIL_FROM || "CareLink <alerts@carelink.local>",
        to: process.env.ALERT_EMAIL_TO,
        subject: `CareLink missed task alert: ${alert.parentName}`,
        text: summary,
      });
    } catch (err) {
      console.warn(
        `[missedTaskAlerts] Email notification skipped/failed: ${err.message}`
      );
    }
  }
}

export async function checkMissedTasksAndNotify({
  now = new Date(),
  notifier = defaultNotifier,
} = {}) {
  const overdueTasks = await Task.find({
    status: "pending",
    dueAt: { $lt: now },
  })
    .sort({ dueAt: 1 })
    .populate("parentId", "name timezone");

  const grouped = new Map();

  for (const task of overdueTasks) {
    if (!task.parentId) continue;
    const parentId = task.parentId._id.toString();

    if (!grouped.has(parentId)) {
      grouped.set(parentId, {
        parentId,
        parentName: task.parentId.name,
        timezone: task.parentId.timezone || "UTC",
        generatedAt: now.toISOString(),
        taskCount: 0,
        tasks: [],
      });
    }

    const alert = grouped.get(parentId);
    alert.tasks.push(formatTask(task));
    alert.taskCount = alert.tasks.length;
  }

  const alerts = [...grouped.values()];

  for (const alert of alerts) {
    await notifier(alert);
  }

  return {
    checkedAt: now.toISOString(),
    overdueTasks: overdueTasks.length,
    parentsNotified: alerts.length,
    alerts,
  };
}

async function runCli() {
  dotenv.config();

  const mongoUri =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/carelink";
  await connectDB(mongoUri);

  try {
    const result = await checkMissedTasksAndNotify();
    console.log(
      `[missedTaskAlerts] Checked ${result.overdueTasks} overdue task(s) across ${result.parentsNotified} parent(s).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  runCli().catch((err) => {
    console.error("[missedTaskAlerts] Failed:", err);
    process.exitCode = 1;
  });
}
