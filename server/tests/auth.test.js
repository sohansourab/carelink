import { beforeAll, afterAll, afterEach, describe, it, expect } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../src/app.js";
import User from "../src/models/User.js";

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
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

const owner = {
  name: "Alice",
  email: "alice@example.com",
  password: "secret123",
  role: "owner",
};

const helper = {
  name: "Bob",
  email: "bob@example.com",
  password: "secret456",
  role: "helper",
};

async function register(user) {
  return request(app).post("/api/auth/register").send(user);
}

describe("POST /api/auth/register", () => {
  it("registers an owner and returns a token and safe user", async () => {
    const res = await register(owner);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: owner.name,
      email: owner.email,
      role: "owner",
    });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("registers a helper", async () => {
    const res = await register(helper);

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("helper");
  });

  it("returns 409 for a duplicate email", async () => {
    await register(owner);
    const res = await register({ ...owner, email: "ALICE@example.com" });

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it("returns 400 with details for an invalid payload", async () => {
    const res = await register({
      name: "",
      email: "not-an-email",
      password: "123",
      role: "admin",
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
    expect(res.body.details.length).toBeGreaterThan(0);
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with valid credentials", async () => {
    await register(owner);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.email, password: owner.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(owner.email);
    expect(res.body.user.role).toBe("owner");
  });

  it("returns 401 for a wrong password", async () => {
    await register(owner);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.email, password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid credentials");
  });
});

describe("GET /api/auth/me", () => {
  it("returns the current user for a valid token", async () => {
    const registered = await register(helper);

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${registered.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: registered.body.user.id,
      name: helper.name,
      email: helper.email,
      role: "helper",
    });
  });

  it("returns 401 when the token is missing", async () => {
    const res = await request(app).get("/api/auth/me");

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual(expect.any(String));
  });
});
