import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import User from "../models/User.js";
import Parent from "../models/Parent.js";
import Task from "../models/Task.js";
import CareNote from "../models/CareNote.js";

dotenv.config();

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function seed() {
  const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/carelink";
  await connectDB(mongoUri);

  const passwordHash = await bcrypt.hash("password123", 10);

  const owner = await User.findOneAndUpdate(
    { email: "owner@carelink.dev" },
    {
      $set: {
        name: "Olivia Carter",
        email: "owner@carelink.dev",
        passwordHash,
        role: "owner",
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );

  const helper = await User.findOneAndUpdate(
    { email: "helper@carelink.dev" },
    {
      $set: {
        name: "Sam Rivera",
        email: "helper@carelink.dev",
        passwordHash,
        role: "helper",
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );

  const parent = await Parent.findOneAndUpdate(
    { ownerId: owner._id, name: "Margaret Carter" },
    {
      $set: {
        age: 78,
        emergencyContacts: [
          { name: "Daniel Carter", phone: "555-0101", relation: "Son" },
        ],
        ownerId: owner._id,
        helperIds: [helper._id],
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );

  const now = new Date();

  const taskUpdates = [
    {
      filter: { parentId: parent._id, title: "Evening blood pressure medicine" },
      update: {
        $set: {
          type: "medicine",
          dueAt: new Date(now.getTime() - 3 * HOUR),
          status: "pending",
          repeatDaily: false,
        },
        $unset: { completedAt: "", completedBy: "", completionNote: "" },
      },
    },
    {
      filter: { parentId: parent._id, title: "Morning heart medicine" },
      update: {
        $set: {
          type: "medicine",
          dueAt: new Date(now.getTime() + DAY),
          status: "pending",
          repeatDaily: true,
        },
        $unset: { completedAt: "", completedBy: "", completionNote: "" },
      },
    },
    {
      filter: { parentId: parent._id, title: "Cardiology follow-up" },
      update: {
        $set: {
          type: "doctor",
          dueAt: new Date(now.getTime() - DAY),
          status: "completed",
          repeatDaily: false,
          completedAt: new Date(now.getTime() - 3 * HOUR),
          completedBy: helper._id,
          completionNote: "Dr. Patel confirmed the results look good.",
        },
      },
    },
  ];

  for (const { filter, update } of taskUpdates) {
    await Task.findOneAndUpdate(
      filter,
      update,
      { upsert: true, returnDocument: "after", runValidators: true }
    );
  }

  const notes = [
    {
      authorId: owner._id,
      body: "Margaret prefers her evening medicine with a light snack.",
    },
    {
      authorId: helper._id,
      body: "Walked with Margaret after lunch today — she seemed cheerful and steady.",
    },
  ];

  for (const note of notes) {
    await CareNote.updateOne(
      { parentId: parent._id, authorId: note.authorId, body: note.body },
      {
        $setOnInsert: {
          parentId: parent._id,
          authorId: note.authorId,
          body: note.body,
        },
      },
      { upsert: true }
    );
  }

  console.log("CareLink demo data seeded successfully.");
  console.log("Demo accounts:");
  console.log("  Owner:  owner@carelink.dev / password123");
  console.log("  Helper: helper@carelink.dev / password123");
  console.log(`Parent: ${parent.name} (assigned to ${owner.email}, helper ${helper.email})`);
  console.log("Seeded 3 tasks and 2 care notes.");
}

try {
  await seed();
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
