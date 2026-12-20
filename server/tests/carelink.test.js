import { beforeAll, afterAll, afterEach, describe, it, expect } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Parent from "../src/models/Parent.js";
import Task from "../src/models/Task.js";
import CareNote from "../src/models/CareNote.js";

let mongoServer;

beforeAll(async () => {
  process.env.JWT_SECRET = "test-secret";
  // Use a test database from the env if provided; otherwise run in memory.
  const uri = process.env.TEST_MONGO_URI || process.env.MONGO_URI;

  if (uri) {
    await mongoose.connect(uri);
  } else {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }
});

afterEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Parent.deleteMany({}),
    Task.deleteMany({}),
    CareNote.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

const ownerData = { name: "Owner", email: "owner@example.com", password: "secret123", role: "owner" };
const helperData = { name: "Helper", email: "helper@example.com", password: "secret123", role: "helper" };
const outsiderData = { name: "Outsider", email: "outsider@example.com", password: "secret123", role: "helper" };

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function register(user) {
  const res = await request(app).post("/api/auth/register").send(user);
  expect(res.status).toBe(201);
  return { token: res.body.token, user: res.body.user };
}

async function setup() {
  const owner = await register(ownerData);
  const helper = await register(helperData);
  const outsider = await register(outsiderData);
  return { owner, helper, outsider };
}

async function createParentFor(token, overrides = {}) {
  const res = await request(app)
    .post("/api/parents")
    .set(auth(token))
    .send({
      name: "Margaret",
      age: 78,
      emergencyContacts: [{ name: "Jane Doe", phone: "555-0100", relation: "Daughter" }],
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body;
}

async function assignHelper(ownerToken, parentId, email) {
  const res = await request(app)
    .post(`/api/parents/${parentId}/helpers`)
    .set(auth(ownerToken))
    .send({ email });
  expect(res.status).toBe(200);
  return res.body;
}

function createTask(token, parentId, data) {
  return request(app)
    .post(`/api/parents/${parentId}/tasks`)
    .set(auth(token))
    .send(data);
}

describe("Parents and helpers", () => {
  it("lets an owner create a parent and assign a helper by email", async () => {
    const { owner, helper } = await setup();

    const created = await request(app).post("/api/parents").set(auth(owner.token)).send({
      name: "Margaret",
      age: 78,
      emergencyContacts: [{ name: "Jane Doe", phone: "555-0100", relation: "Daughter" }],
    });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: "Margaret",
      age: 78,
      ownerId: owner.user.id,
      helperIds: [],
    });
    expect(created.body.emergencyContacts).toEqual([
      { name: "Jane Doe", phone: "555-0100", relation: "Daughter" },
    ]);

    const assigned = await assignHelper(owner.token, created.body._id, "HELPER@Example.com");
    expect(assigned.helperIds).toEqual([helper.user.id]);

    const reassigned = await assignHelper(owner.token, created.body._id, helper.user.email);
    expect(reassigned.helperIds).toHaveLength(1);

    const detail = await request(app)
      .get(`/api/parents/${created.body._id}`)
      .set(auth(owner.token));

    expect(detail.status).toBe(200);
    expect(detail.body.ownerId).toEqual({
      _id: owner.user.id,
      name: owner.user.name,
      email: owner.user.email,
      role: "owner",
    });
    expect(detail.body.helperIds).toEqual([
      { _id: helper.user.id, name: helper.user.name, email: helper.user.email, role: "helper" },
    ]);

    const nonHelper = await request(app)
      .post(`/api/parents/${created.body._id}/helpers`)
      .set(auth(owner.token))
      .send({ email: owner.user.email });

    expect(nonHelper.status).toBe(404);
  });

  it("limits helper visibility to assigned parents and returns 403 for unassigned users", async () => {
    const { owner, helper, outsider } = await setup();
    const assignedParent = await createParentFor(owner.token, { name: "Assigned Parent" });
    const hiddenParent = await createParentFor(owner.token, { name: "Hidden Parent" });

    await assignHelper(owner.token, assignedParent._id, helper.user.email);

    const helperList = await request(app).get("/api/parents").set(auth(helper.token));
    expect(helperList.status).toBe(200);
    expect(helperList.body).toHaveLength(1);
    expect(helperList.body[0]._id).toBe(assignedParent._id);
    expect(helperList.body[0].ownerId.email).toBe(owner.user.email);
    expect(helperList.body[0].helperIds[0].email).toBe(helper.user.email);

    const ownerList = await request(app).get("/api/parents").set(auth(owner.token));
    expect(ownerList.body).toHaveLength(2);

    const helperDetail = await request(app)
      .get(`/api/parents/${assignedParent._id}`)
      .set(auth(helper.token));
    expect(helperDetail.status).toBe(200);

    const helperDashboard = await request(app)
      .get(`/api/parents/${assignedParent._id}/dashboard`)
      .set(auth(helper.token));
    expect(helperDashboard.status).toBe(200);

    const helperNotes = await request(app)
      .get(`/api/parents/${assignedParent._id}/notes`)
      .set(auth(helper.token));
    expect(helperNotes.status).toBe(200);

    const hiddenDetail = await request(app)
      .get(`/api/parents/${hiddenParent._id}`)
      .set(auth(helper.token));
    expect(hiddenDetail.status).toBe(403);

    const outsiderList = await request(app).get("/api/parents").set(auth(outsider.token));
    expect(outsiderList.body).toEqual([]);

    const outsiderDetail = await request(app)
      .get(`/api/parents/${assignedParent._id}`)
      .set(auth(outsider.token));
    expect(outsiderDetail.status).toBe(403);

    const outsiderDashboard = await request(app)
      .get(`/api/parents/${assignedParent._id}/dashboard`)
      .set(auth(outsider.token));
    expect(outsiderDashboard.status).toBe(403);

    const outsiderNotes = await request(app)
      .get(`/api/parents/${assignedParent._id}/notes`)
      .set(auth(outsider.token));
    expect(outsiderNotes.status).toBe(403);

    const outsiderNewNote = await request(app)
      .post(`/api/parents/${assignedParent._id}/notes`)
      .set(auth(outsider.token))
      .send({ body: "Should not be saved" });
    expect(outsiderNewNote.status).toBe(403);
  });
});

describe("Tasks and dashboard", () => {
  it("lets an owner create upcoming, missed, and repeating tasks", async () => {
    const { owner } = await setup();
    const parent = await createParentFor(owner.token);
    const future = new Date(Date.now() + 2 * HOUR).toISOString();
    const past = new Date(Date.now() - 2 * HOUR).toISOString();

    const upcoming = await createTask(owner.token, parent._id, {
      title: "Doctor visit",
      type: "doctor",
      dueAt: future,
    });
    expect(upcoming.status).toBe(201);
    expect(upcoming.body).toMatchObject({
      parentId: parent._id,
      title: "Doctor visit",
      type: "doctor",
      status: "pending",
      repeatDaily: false,
    });
    expect(upcoming.body.dueAt).toBe(future);

    const missed = await createTask(owner.token, parent._id, {
      title: "Missed medicine",
      type: "medicine",
      dueAt: past,
    });
    expect(missed.status).toBe(201);
    expect(missed.body.status).toBe("pending");

    const repeating = await createTask(owner.token, parent._id, {
      title: "Daily medicine",
      type: "medicine",
      dueAt: future,
      repeatDaily: true,
    });
    expect(repeating.status).toBe(201);
    expect(repeating.body.repeatDaily).toBe(true);
    expect(repeating.body.status).toBe("pending");
  });

  it("buckets dashboard tasks into upcoming, missed, and completed sorted by dueAt", async () => {
    const { owner } = await setup();
    const parent = await createParentFor(owner.token);
    const now = Date.now();

    const inputs = [
      { title: "Upcoming later", type: "doctor", dueAt: new Date(now + 4 * HOUR).toISOString() },
      { title: "Missed older", type: "medicine", dueAt: new Date(now - 3 * HOUR).toISOString() },
      { title: "Done task", type: "doctor", dueAt: new Date(now + 2 * HOUR).toISOString() },
      { title: "Upcoming soon", type: "medicine", dueAt: new Date(now + 1 * HOUR).toISOString() },
      { title: "Missed recent", type: "medicine", dueAt: new Date(now - 1 * HOUR).toISOString() },
    ];

    const tasks = [];
    for (const input of inputs) {
      const res = await createTask(owner.token, parent._id, input);
      expect(res.status).toBe(201);
      tasks.push(res.body);
    }

    const doneTask = tasks.find((task) => task.title === "Done task");
    const completed = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${doneTask._id}/complete`)
      .set(auth(owner.token))
      .send({ note: "All done" });

    expect(completed.status).toBe(200);
    expect(completed.body.task.status).toBe("completed");
    expect(completed.body.nextTask).toBeNull();

    const res = await request(app)
      .get(`/api/parents/${parent._id}/dashboard`)
      .set(auth(owner.token));

    expect(res.status).toBe(200);
    expect(res.body.parent._id).toBe(parent._id);
    expect(res.body.counts).toEqual({ upcoming: 2, completed: 1, missed: 2 });
    expect(res.body.tasks.upcoming.map((task) => task.title)).toEqual([
      "Upcoming soon",
      "Upcoming later",
    ]);
    expect(res.body.tasks.completed.map((task) => task.title)).toEqual(["Done task"]);
    expect(res.body.tasks.missed.map((task) => task.title)).toEqual([
      "Missed older",
      "Missed recent",
    ]);
  });

  it("completes a repeating task once and creates exactly one next-day copy", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const createRes = await createTask(owner.token, parent._id, {
      title: "Blood pressure medicine",
      type: "medicine",
      dueAt: new Date(Date.now() + HOUR).toISOString(),
      repeatDaily: true,
    });
    const task = createRes.body;

    const completeUrl = `/api/parents/${parent._id}/tasks/${task._id}/complete`;

    const first = await request(app)
      .patch(completeUrl)
      .set(auth(helper.token))
      .send({ note: "  Given with water  " });

    expect(first.status).toBe(200);
    expect(first.body.task.status).toBe("completed");
    expect(first.body.task.completionNote).toBe("Given with water");
    expect(first.body.task.completedBy).toBe(helper.user.id);
    expect(first.body.task.completedAt).toEqual(expect.any(String));
    expect(first.body.nextTask).toMatchObject({
      parentId: parent._id,
      title: task.title,
      type: "medicine",
      status: "pending",
      repeatDaily: true,
    });
    expect(new Date(first.body.nextTask.dueAt).getTime() - new Date(task.dueAt).getTime()).toBe(DAY);

    const second = await request(app)
      .patch(completeUrl)
      .set(auth(helper.token))
      .send({ note: "Second tap" });

    expect(second.status).toBe(200);
    expect(second.body.task.status).toBe("completed");
    expect(second.body.nextTask).toBeNull();

    const count = await Task.countDocuments({ parentId: parent._id, title: task.title });
    expect(count).toBe(2);
  });

  it("creates exactly one next-day copy under concurrent repeating-task completion", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const createRes = await createTask(owner.token, parent._id, {
      title: "Concurrent daily medicine",
      type: "medicine",
      dueAt: new Date(Date.now() + HOUR).toISOString(),
      repeatDaily: true,
    });
    const task = createRes.body;
    const completeUrl = `/api/parents/${parent._id}/tasks/${task._id}/complete`;

    const responses = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        request(app)
          .patch(completeUrl)
          .set(auth(helper.token))
          .send({ note: `Tap ${i}` })
      )
    );

    expect(responses.every((res) => res.status === 200)).toBe(true);
    expect(responses.filter((res) => res.body.nextTask !== null)).toHaveLength(1);
    expect(responses.filter((res) => res.body.nextTask === null)).toHaveLength(4);
    expect(responses.every((res) => res.body.task.status === "completed")).toBe(true);

    const count = await Task.countDocuments({
      parentId: parent._id,
      title: "Concurrent daily medicine",
    });
    expect(count).toBe(2);
  });
});

describe("Care notes", () => {
  it("creates notes and lists them newest first for owner and linked helper", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const ownerNote = await request(app)
      .post(`/api/parents/${parent._id}/notes`)
      .set(auth(owner.token))
      .send({ body: "  Owner note  " });

    expect(ownerNote.status).toBe(201);
    expect(ownerNote.body.body).toBe("Owner note");
    expect(ownerNote.body.parentId).toBe(parent._id);
    expect(ownerNote.body.authorId).toEqual({
      _id: owner.user.id,
      name: owner.user.name,
      role: "owner",
    });

    await new Promise((resolve) => setTimeout(resolve, 10));

    const helperNote = await request(app)
      .post(`/api/parents/${parent._id}/notes`)
      .set(auth(helper.token))
      .send({ body: "Helper note" });

    expect(helperNote.status).toBe(201);
    expect(helperNote.body.authorId).toEqual({
      _id: helper.user.id,
      name: helper.user.name,
      role: "helper",
    });

    for (const token of [owner.token, helper.token]) {
      const list = await request(app)
        .get(`/api/parents/${parent._id}/notes`)
        .set(auth(token));

      expect(list.status).toBe(200);
      expect(list.body.map((note) => note.body)).toEqual(["Helper note", "Owner note"]);
      expect(list.body[0].authorId.name).toBe(helper.user.name);
      expect(list.body[1].authorId.name).toBe(owner.user.name);
    }
  });
});

describe("Validation and errors", () => {
  it("returns 400 for invalid payloads", async () => {
    const { owner } = await setup();
    const parent = await createParentFor(owner.token);

    const badParent = await request(app)
      .post("/api/parents")
      .set(auth(owner.token))
      .send({ name: "", age: "old" });
    expect(badParent.status).toBe(400);
    expect(badParent.body.error).toBe("Validation failed");
    expect(Array.isArray(badParent.body.details)).toBe(true);

    const badHelper = await request(app)
      .post(`/api/parents/${parent._id}/helpers`)
      .set(auth(owner.token))
      .send({ email: "not-an-email" });
    expect(badHelper.status).toBe(400);

    const badTask = await createTask(owner.token, parent._id, {
      title: " ",
      type: "laundry",
      dueAt: "not-a-date",
    });
    expect(badTask.status).toBe(400);
    expect(badTask.body.details.length).toBeGreaterThanOrEqual(3);

    const badNote = await request(app)
      .post(`/api/parents/${parent._id}/notes`)
      .set(auth(owner.token))
      .send({ body: "   " });
    expect(badNote.status).toBe(400);
  });

  it("returns 400 for invalid ObjectIds", async () => {
    const { owner } = await setup();
    const parent = await createParentFor(owner.token);

    const badDetail = await request(app)
      .get("/api/parents/not-an-object-id")
      .set(auth(owner.token));
    expect(badDetail.status).toBe(400);

    const badDashboard = await request(app)
      .get("/api/parents/not-an-object-id/dashboard")
      .set(auth(owner.token));
    expect(badDashboard.status).toBe(400);

    const badNotes = await request(app)
      .get("/api/parents/not-an-object-id/notes")
      .set(auth(owner.token));
    expect(badNotes.status).toBe(400);

    const badTaskComplete = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/not-an-object-id/complete`)
      .set(auth(owner.token))
      .send({});
    expect(badTaskComplete.status).toBe(400);
  });
});

describe("Phase 2 CRUD endpoints", () => {
  it("lets only the owner unassign a helper", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const helperAttempt = await request(app)
      .delete(`/api/parents/${parent._id}/helpers/${helper.user.id}`)
      .set(auth(helper.token));
    expect(helperAttempt.status).toBe(403);

    const invalidId = await request(app)
      .delete(`/api/parents/${parent._id}/helpers/not-an-object-id`)
      .set(auth(owner.token));
    expect(invalidId.status).toBe(400);

    const removed = await request(app)
      .delete(`/api/parents/${parent._id}/helpers/${helper.user.id}`)
      .set(auth(owner.token));
    expect(removed.status).toBe(200);
    expect(removed.body.helperIds).toEqual([]);

    const lostAccess = await request(app)
      .get(`/api/parents/${parent._id}`)
      .set(auth(helper.token));
    expect(lostAccess.status).toBe(403);
  });

  it("lets only the owner edit and delete tasks", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const created = await createTask(owner.token, parent._id, {
      title: "Original task",
      type: "medicine",
      dueAt: new Date(Date.now() + HOUR).toISOString(),
      repeatDaily: false,
    });
    const task = created.body;
    const newDueAt = new Date(Date.now() + 2 * DAY).toISOString();

    const helperEdit = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${task._id}`)
      .set(auth(helper.token))
      .send({ title: "Helper edit" });
    expect(helperEdit.status).toBe(403);

    const helperDelete = await request(app)
      .delete(`/api/parents/${parent._id}/tasks/${task._id}`)
      .set(auth(helper.token));
    expect(helperDelete.status).toBe(403);

    const invalidBody = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${task._id}`)
      .set(auth(owner.token))
      .send({ dueAt: "not-a-date" });
    expect(invalidBody.status).toBe(400);

    const invalidId = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/not-an-object-id`)
      .set(auth(owner.token))
      .send({ title: "Nope" });
    expect(invalidId.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missing = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${missingId}`)
      .set(auth(owner.token))
      .send({ title: "Nope" });
    expect(missing.status).toBe(404);

    const edited = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${task._id}`)
      .set(auth(owner.token))
      .send({
        title: "Updated task",
        type: "doctor",
        dueAt: newDueAt,
        repeatDaily: true,
      });
    expect(edited.status).toBe(200);
    expect(edited.body).toMatchObject({
      title: "Updated task",
      type: "doctor",
      repeatDaily: true,
    });
    expect(edited.body.dueAt).toBe(newDueAt);

    const removed = await request(app)
      .delete(`/api/parents/${parent._id}/tasks/${task._id}`)
      .set(auth(owner.token));
    expect(removed.status).toBe(200);
    expect(removed.body.success).toBe(true);

    const removedAgain = await request(app)
      .delete(`/api/parents/${parent._id}/tasks/${task._id}`)
      .set(auth(owner.token));
    expect(removedAgain.status).toBe(404);
  });

  it("enforces care note edit and delete permissions", async () => {
    const { owner, helper, outsider } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);
    await assignHelper(owner.token, parent._id, outsider.user.email);

    const ownerNoteRes = await request(app)
      .post(`/api/parents/${parent._id}/notes`)
      .set(auth(owner.token))
      .send({ body: "Owner note" });
    const ownerNote = ownerNoteRes.body;

    const helperNoteRes = await request(app)
      .post(`/api/parents/${parent._id}/notes`)
      .set(auth(helper.token))
      .send({ body: "Helper note" });
    const helperNote = helperNoteRes.body;

    const authorEdit = await request(app)
      .patch(`/api/parents/${parent._id}/notes/${helperNote._id}`)
      .set(auth(helper.token))
      .send({ body: "Helper edited" });
    expect(authorEdit.status).toBe(200);
    expect(authorEdit.body.body).toBe("Helper edited");

    const ownerEditDenied = await request(app)
      .patch(`/api/parents/${parent._id}/notes/${helperNote._id}`)
      .set(auth(owner.token))
      .send({ body: "Owner override" });
    expect(ownerEditDenied.status).toBe(403);

    const helperEditDenied = await request(app)
      .patch(`/api/parents/${parent._id}/notes/${ownerNote._id}`)
      .set(auth(helper.token))
      .send({ body: "Helper override" });
    expect(helperEditDenied.status).toBe(403);

    const invalidNoteId = await request(app)
      .patch(`/api/parents/${parent._id}/notes/not-an-object-id`)
      .set(auth(helper.token))
      .send({ body: "Updated" });
    expect(invalidNoteId.status).toBe(400);

    const missingNoteId = new mongoose.Types.ObjectId().toString();
    const missingNote = await request(app)
      .patch(`/api/parents/${parent._id}/notes/${missingNoteId}`)
      .set(auth(helper.token))
      .send({ body: "Updated" });
    expect(missingNote.status).toBe(404);

    const outsiderDelete = await request(app)
      .delete(`/api/parents/${parent._id}/notes/${ownerNote._id}`)
      .set(auth(outsider.token));
    expect(outsiderDelete.status).toBe(403);

    const authorDelete = await request(app)
      .delete(`/api/parents/${parent._id}/notes/${ownerNote._id}`)
      .set(auth(owner.token));
    expect(authorDelete.status).toBe(200);

    const ownerDeletesHelperNote = await request(app)
      .delete(`/api/parents/${parent._id}/notes/${helperNote._id}`)
      .set(auth(owner.token));
    expect(ownerDeletesHelperNote.status).toBe(200);

    const noteCount = await CareNote.countDocuments({ parentId: parent._id });
    expect(noteCount).toBe(0);
  });

  it("paginates care notes with page and before cursor while keeping array default", async () => {
    const { owner } = await setup();
    const parent = await createParentFor(owner.token);

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post(`/api/parents/${parent._id}/notes`)
        .set(auth(owner.token))
        .send({ body: `Note ${i}` });
      expect(res.status).toBe(201);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    const legacy = await request(app)
      .get(`/api/parents/${parent._id}/notes`)
      .set(auth(owner.token));
    expect(legacy.status).toBe(200);
    expect(Array.isArray(legacy.body)).toBe(true);
    expect(legacy.body).toHaveLength(5);

    const firstPage = await request(app)
      .get(`/api/parents/${parent._id}/notes?page=1&limit=2`)
      .set(auth(owner.token));
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.notes.map((note) => note.body)).toEqual(["Note 4", "Note 3"]);
    expect(firstPage.body.hasMore).toBe(true);
    expect(firstPage.body.nextBefore).toEqual(expect.any(String));

    const secondPage = await request(app)
      .get(`/api/parents/${parent._id}/notes?page=2&limit=2`)
      .set(auth(owner.token));
    expect(secondPage.body.notes.map((note) => note.body)).toEqual(["Note 2", "Note 1"]);
    expect(secondPage.body.hasMore).toBe(true);

    const cursorPage = await request(app)
      .get(
        `/api/parents/${parent._id}/notes?limit=2&before=${encodeURIComponent(
          firstPage.body.nextBefore
        )}`
      )
      .set(auth(owner.token));
    expect(cursorPage.status).toBe(200);
    expect(cursorPage.body.notes.map((note) => note.body)).toEqual(["Note 2", "Note 1"]);

    const badLimit = await request(app)
      .get(`/api/parents/${parent._id}/notes?limit=0`)
      .set(auth(owner.token));
    expect(badLimit.status).toBe(400);
  });

  it("lets only the owner update the parent profile", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const helperAttempt = await request(app)
      .patch(`/api/parents/${parent._id}`)
      .set(auth(helper.token))
      .send({ name: "Not allowed" });
    expect(helperAttempt.status).toBe(403);

    const badBody = await request(app)
      .patch(`/api/parents/${parent._id}`)
      .set(auth(owner.token))
      .send({ age: -5 });
    expect(badBody.status).toBe(400);

    const emptyBody = await request(app)
      .patch(`/api/parents/${parent._id}`)
      .set(auth(owner.token))
      .send({});
    expect(emptyBody.status).toBe(400);

    const updated = await request(app)
      .patch(`/api/parents/${parent._id}`)
      .set(auth(owner.token))
      .send({
        name: "Margaret Updated",
        age: 80,
        emergencyContact: {
          name: "Jane Updated",
          phone: "555-0199",
          relation: "Daughter",
        },
      });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe("Margaret Updated");
    expect(updated.body.age).toBe(80);
    expect(updated.body.emergencyContacts).toEqual([
      { name: "Jane Updated", phone: "555-0199", relation: "Daughter" },
    ]);
  });
});

describe("Phase 3 scheduling and timezones", () => {
  it("sets, defaults, and validates parent timezones", async () => {
    const { owner, helper } = await setup();
    const defaultParent = await createParentFor(owner.token);
    expect(defaultParent.timezone).toBe("UTC");

    const created = await request(app)
      .post("/api/parents")
      .set(auth(owner.token))
      .send({ name: "Kolkata Parent", timezone: "Asia/Kolkata" });
    expect(created.status).toBe(201);
    expect(created.body.timezone).toBe("Asia/Kolkata");

    const invalidCreate = await request(app)
      .post("/api/parents")
      .set(auth(owner.token))
      .send({ name: "Bad Zone", timezone: "Mars/Olympus" });
    expect(invalidCreate.status).toBe(400);

    await assignHelper(owner.token, defaultParent._id, helper.user.email);

    const helperPatch = await request(app)
      .patch(`/api/parents/${defaultParent._id}`)
      .set(auth(helper.token))
      .send({ timezone: "America/New_York" });
    expect(helperPatch.status).toBe(403);

    const invalidPatch = await request(app)
      .patch(`/api/parents/${defaultParent._id}`)
      .set(auth(owner.token))
      .send({ timezone: "Not/AZone" });
    expect(invalidPatch.status).toBe(400);

    const updated = await request(app)
      .patch(`/api/parents/${defaultParent._id}`)
      .set(auth(owner.token))
      .send({ timezone: "America/New_York" });
    expect(updated.status).toBe(200);
    expect(updated.body.timezone).toBe("America/New_York");

    const detail = await request(app)
      .get(`/api/parents/${defaultParent._id}`)
      .set(auth(owner.token));
    expect(detail.body.timezone).toBe("America/New_York");
  });

  it("creates timezone-aware next-day copies for repeating tasks", async () => {
    const { owner, helper } = await setup();
    const parent = await createParentFor(owner.token, {
      timezone: "America/New_York",
    });
    await assignHelper(owner.token, parent._id, helper.user.email);

    const created = await createTask(owner.token, parent._id, {
      title: "DST medicine",
      type: "medicine",
      dueAt: "2026-03-07T14:00:00.000Z",
      repeatDaily: true,
    });
    expect(created.status).toBe(201);

    const completed = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${created.body._id}/complete`)
      .set(auth(helper.token))
      .send({});
    expect(completed.status).toBe(200);
    expect(completed.body.nextTask.dueAt).toBe("2026-03-08T13:00:00.000Z");
  });

  it("lets assigned helpers snooze pending tasks and logs a care note", async () => {
    const { owner, helper, outsider } = await setup();
    const parent = await createParentFor(owner.token);
    await assignHelper(owner.token, parent._id, helper.user.email);

    const originalDueAt = new Date(Date.now() + 2 * HOUR);
    const created = await createTask(owner.token, parent._id, {
      title: "Snooze medicine",
      type: "medicine",
      dueAt: originalDueAt.toISOString(),
    });
    const task = created.body;
    const snoozeUrl = `/api/parents/${parent._id}/tasks/${task._id}/snooze`;

    const outsiderAttempt = await request(app)
      .patch(snoozeUrl)
      .set(auth(outsider.token))
      .send({ minutes: 30 });
    expect(outsiderAttempt.status).toBe(403);

    const invalidMinutes = await request(app)
      .patch(snoozeUrl)
      .set(auth(helper.token))
      .send({ minutes: 45 });
    expect(invalidMinutes.status).toBe(400);

    const invalidId = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/not-an-object-id/snooze`)
      .set(auth(helper.token))
      .send({ minutes: 30 });
    expect(invalidId.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missing = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${missingId}/snooze`)
      .set(auth(helper.token))
      .send({ minutes: 30 });
    expect(missing.status).toBe(404);

    const snoozed = await request(app)
      .patch(snoozeUrl)
      .set(auth(helper.token))
      .send({ minutes: 60, reason: "Pharmacy delay" });
    expect(snoozed.status).toBe(200);
    expect(new Date(snoozed.body.task.dueAt).getTime()).toBe(
      originalDueAt.getTime() + 60 * 60 * 1000
    );
    expect(snoozed.body.note.body).toContain(helper.user.name);
    expect(snoozed.body.note.body).toContain("60 minutes");
    expect(snoozed.body.note.body).toContain("Pharmacy delay");
    expect(snoozed.body.note.authorId._id).toBe(helper.user.id);

    const notes = await request(app)
      .get(`/api/parents/${parent._id}/notes`)
      .set(auth(owner.token));
    expect(notes.status).toBe(200);
    expect(notes.body.some((note) => note.body === snoozed.body.note.body)).toBe(true);

    const defaultSnooze = await request(app)
      .patch(snoozeUrl)
      .set(auth(owner.token))
      .send({});
    expect(defaultSnooze.status).toBe(200);
    expect(new Date(defaultSnooze.body.task.dueAt).getTime()).toBe(
      originalDueAt.getTime() + 90 * 60 * 1000
    );
    expect(defaultSnooze.body.note.body).toContain("30 minutes");

    const completed = await request(app)
      .patch(`/api/parents/${parent._id}/tasks/${task._id}/complete`)
      .set(auth(helper.token))
      .send({});
    expect(completed.status).toBe(200);

    const snoozeCompleted = await request(app)
      .patch(snoozeUrl)
      .set(auth(helper.token))
      .send({ minutes: 30 });
    expect(snoozeCompleted.status).toBe(400);
  });
});
