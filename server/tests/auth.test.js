import { beforeAll, afterAll, afterEach, describe, it, expect } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../src/app.js";
import User from "../src/models/User.js";
import RefreshToken from "../src/models/RefreshToken.js";
import PasswordResetToken from "../src/models/PasswordResetToken.js";
import EmailVerificationToken from "../src/models/EmailVerificationToken.js";
import { getMailOutbox, clearMailOutbox } from "../src/utils/mailer.js";
import { hashToken } from "../src/utils/authTokens.js";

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
    RefreshToken.deleteMany({}),
    PasswordResetToken.deleteMany({}),
    EmailVerificationToken.deleteMany({}),
  ]);
  clearMailOutbox();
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

function cookiePair(res, name) {
  const entry = (res.headers["set-cookie"] || []).find((cookie) =>
    cookie.startsWith(`${name}=`)
  );
  return entry ? entry.split(";")[0] : "";
}

function allCookies(res) {
  return (res.headers["set-cookie"] || [])
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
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

describe("HttpOnly cookie sessions and refresh tokens", () => {
  it("issues HttpOnly auth cookies on register and login and accepts them on /me", async () => {
    const registered = await register(owner);
    const registerCookies = registered.headers["set-cookie"] || [];
    const accessCookie = registerCookies.find((cookie) =>
      cookie.startsWith("carelink_access=")
    );
    const refreshCookie = registerCookies.find((cookie) =>
      cookie.startsWith("carelink_refresh=")
    );

    expect(accessCookie).toBeDefined();
    expect(refreshCookie).toBeDefined();
    for (const cookie of [accessCookie, refreshCookie]) {
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
    }

    const viaCookie = await request(app)
      .get("/api/auth/me")
      .set("Cookie", allCookies(registered));
    expect(viaCookie.status).toBe(200);
    expect(viaCookie.body.user.email).toBe(owner.email);
    expect(viaCookie.body.emailVerified).toBe(false);

    const loggedIn = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.email, password: owner.password });
    expect(loggedIn.status).toBe(200);
    expect(cookiePair(loggedIn, "carelink_access")).not.toBe("");
    expect(cookiePair(loggedIn, "carelink_refresh")).not.toBe("");

    const meViaLoginCookie = await request(app)
      .get("/api/auth/me")
      .set("Cookie", allCookies(loggedIn));
    expect(meViaLoginCookie.status).toBe(200);
    expect(meViaLoginCookie.body.user.email).toBe(owner.email);
  });

  it("rotates refresh tokens and rejects revoked or reused tokens", async () => {
    const registered = await register(helper);
    const originalCookies = allCookies(registered);
    const originalRefresh = cookiePair(registered, "carelink_refresh");

    expect(originalRefresh).not.toBe("");

    const refreshed = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", originalCookies);

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.token).toEqual(expect.any(String));
    expect(refreshed.body.user.email).toBe(helper.email);

    const rotatedRefresh = cookiePair(refreshed, "carelink_refresh");
    expect(rotatedRefresh).not.toBe("");
    expect(rotatedRefresh).not.toBe(originalRefresh);

    const meWithRotatedCookies = await request(app)
      .get("/api/auth/me")
      .set("Cookie", allCookies(refreshed));
    expect(meWithRotatedCookies.status).toBe(200);
    expect(meWithRotatedCookies.body.user.email).toBe(helper.email);

    const reused = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", originalCookies);
    expect(reused.status).toBe(401);

    const missingCookie = await request(app).post("/api/auth/refresh");
    expect(missingCookie.status).toBe(401);
  });

  it("clears auth cookies on logout and revokes the refresh token", async () => {
    const registered = await register(owner);
    const cookies = allCookies(registered);

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", cookies);

    expect(logoutRes.status).toBe(200);
    const cleared = (logoutRes.headers["set-cookie"] || []).join("\n");
    expect(cleared).toMatch(/carelink_access=;/);
    expect(cleared).toMatch(/carelink_refresh=;/);

    const refreshAfterLogout = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", cookies);
    expect(refreshAfterLogout.status).toBe(401);
  });
});

describe("Password reset and email verification", () => {
  it("returns a generic forgot-password response and resets passwords with a single-use token", async () => {
    const registered = await register(owner);
    clearMailOutbox();

    const unknown = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "missing@example.com" });
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toEqual(expect.any(String));
    expect(getMailOutbox()).toHaveLength(0);

    const forgot = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: owner.email });
    expect(forgot.status).toBe(200);
    expect(forgot.body).toEqual(unknown.body);

    const resetMails = getMailOutbox().filter(
      (mail) => mail.type === "password-reset"
    );
    expect(resetMails).toHaveLength(1);
    const resetToken = resetMails[0].token;
    expect(resetToken).toEqual(expect.any(String));
    expect(resetMails[0].link).toContain("/reset-password?token=");

    const record = await PasswordResetToken.findOne({
      tokenHash: hashToken(resetToken),
    });
    expect(record).toBeTruthy();
    const resetLifetime = record.expiresAt.getTime() - record.createdAt.getTime();
    expect(resetLifetime).toBeGreaterThan(59 * 60 * 1000);
    expect(resetLifetime).toBeLessThanOrEqual(60 * 60 * 1000 + 5000);

    const reset = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password: "new-secret-123" });
    expect(reset.status).toBe(200);

    const reuse = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password: "another-secret-123" });
    expect(reuse.status).toBe(400);

    const oldPasswordLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.email, password: owner.password });
    expect(oldPasswordLogin.status).toBe(401);

    const newPasswordLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.email, password: "new-secret-123" });
    expect(newPasswordLogin.status).toBe(200);

    const refreshAfterReset = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", allCookies(registered));
    expect(refreshAfterReset.status).toBe(401);

    clearMailOutbox();
    const forgotAgain = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: owner.email });
    expect(forgotAgain.status).toBe(200);

    const secondToken = getMailOutbox().find(
      (mail) => mail.type === "password-reset"
    ).token;
    const secondRecord = await PasswordResetToken.findOne({
      tokenHash: hashToken(secondToken),
    });
    secondRecord.expiresAt = new Date(Date.now() - 1000);
    await secondRecord.save();

    const expiredReset = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: secondToken, password: "expired-secret-123" });
    expect(expiredReset.status).toBe(400);
  });

  it("verifies email with a single-use 24-hour token and supports resend", async () => {
    clearMailOutbox();
    const registered = await register(helper);
    expect(registered.body.emailVerified).toBe(false);

    let verifyMails = getMailOutbox().filter(
      (mail) => mail.type === "verify-email"
    );
    expect(verifyMails).toHaveLength(1);
    const firstToken = verifyMails[0].token;
    expect(verifyMails[0].link).toContain("/verify-email?token=");

    const stored = await EmailVerificationToken.findOne({
      tokenHash: hashToken(firstToken),
    });
    expect(stored).toBeTruthy();
    const verifyLifetime = stored.expiresAt.getTime() - stored.createdAt.getTime();
    expect(verifyLifetime).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(verifyLifetime).toBeLessThanOrEqual(24 * 60 * 60 * 1000 + 5000);

    const verified = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: firstToken });
    expect(verified.status).toBe(200);

    const reused = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: firstToken });
    expect(reused.status).toBe(400);

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${registered.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.emailVerified).toBe(true);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: helper.email, password: helper.password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.emailVerified).toBe(true);

    clearMailOutbox();
    const secondUser = await register(owner);
    const secondToken = getMailOutbox().find(
      (mail) => mail.type === "verify-email"
    ).token;
    const secondRecord = await EmailVerificationToken.findOne({
      tokenHash: hashToken(secondToken),
    });
    secondRecord.expiresAt = new Date(Date.now() - 1000);
    await secondRecord.save();

    const expiredVerify = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: secondToken });
    expect(expiredVerify.status).toBe(400);

    clearMailOutbox();
    const resend = await request(app)
      .post("/api/auth/resend-verification")
      .set("Authorization", `Bearer ${secondUser.body.token}`)
      .send({});
    expect(resend.status).toBe(200);

    verifyMails = getMailOutbox().filter(
      (mail) => mail.type === "verify-email"
    );
    expect(verifyMails).toHaveLength(1);
    const resentToken = verifyMails[0].token;
    expect(resentToken).not.toBe(secondToken);

    const oldTokenAfterResend = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: secondToken });
    expect(oldTokenAfterResend.status).toBe(400);

    const verifyResent = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: resentToken });
    expect(verifyResent.status).toBe(200);

    const meAfterResend = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${secondUser.body.token}`);
    expect(meAfterResend.body.emailVerified).toBe(true);
  });
});
