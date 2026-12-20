import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import RefreshToken from "../models/RefreshToken.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import EmailVerificationToken from "../models/EmailVerificationToken.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimit.js";
import { sendMail } from "../utils/mailer.js";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  generateToken,
  getAccessTtlMs,
  getRefreshTtlMs,
  hashToken,
  setAuthCookies,
} from "../utils/authTokens.js";

const router = express.Router();

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

const registerSchema = z.object({
  name: z.string().trim().min(1),
  email: emailSchema,
  password: z.string().min(6),
  role: z.enum(["owner", "helper"]),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(6),
});

const verifyEmailSchema = z.object({
  token: z.string().min(1),
});

const resendVerificationSchema = z.object({
  email: emailSchema.optional(),
});

function clientBaseUrl() {
  const configured = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  return configured.split(",")[0].trim().replace(/\/$/, "");
}

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: Math.floor(getAccessTtlMs() / 1000) }
  );
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

function getTokenFromRequest(req) {
  const cookieToken = req.cookies?.[ACCESS_COOKIE];
  if (cookieToken) return cookieToken;

  const [scheme, token] = (req.headers.authorization || "").split(" ");
  return scheme === "Bearer" && token ? token : null;
}

async function issueSession(res, user) {
  const accessToken = signToken(user);
  const refreshToken = generateToken();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + getRefreshTtlMs()),
  });

  setAuthCookies(res, accessToken, refreshToken);
  return accessToken;
}

async function issueVerificationEmail(user) {
  const now = new Date();
  await EmailVerificationToken.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: now } }
  );

  const token = generateToken();
  await EmailVerificationToken.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + VERIFY_TOKEN_TTL_MS),
  });

  const link = `${clientBaseUrl()}/verify-email?token=${encodeURIComponent(
    token
  )}`;
  await sendMail({
    to: user.email,
    subject: "Verify your CareLink email",
    text: `Verify your CareLink email using this link (valid for 24 hours): ${link}`,
    link,
    token,
    type: "verify-email",
  });
}

router.post(
  "/register",
  authRateLimiter,
  validate(registerSchema),
  async (req, res) => {
    const { name, email, password, role } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role });

    await issueVerificationEmail(user);
    const token = await issueSession(res, user);

    res.status(201).json({
      token,
      user: publicUser(user),
      emailVerified: Boolean(user.emailVerified),
    });
  }
);

router.post(
  "/login",
  authRateLimiter,
  validate(loginSchema),
  async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    const passwordMatches =
      user && (await bcrypt.compare(password, user.passwordHash));

    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = await issueSession(res, user);

    res.json({
      token,
      user: publicUser(user),
      emailVerified: Boolean(user.emailVerified),
    });
  }
);

router.post("/refresh", async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE];
  if (!rawToken) {
    return res.status(401).json({ error: "Refresh token required" });
  }

  const tokenHash = hashToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    return res.status(401).json({ error: "Invalid refresh token" });
  }

  if (stored.revokedAt) {
    return res.status(401).json({ error: "Refresh token has been revoked" });
  }

  const now = new Date();
  if (stored.expiresAt <= now) {
    stored.revokedAt = now;
    await stored.save();
    return res.status(401).json({ error: "Refresh token has expired" });
  }

  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: stored._id, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now } },
    { returnDocument: "after" }
  );

  if (!claimed) {
    return res.status(401).json({ error: "Refresh token has been revoked" });
  }

  const user = await User.findById(stored.userId);
  if (!user) {
    return res.status(401).json({ error: "User not found" });
  }

  const token = await issueSession(res, user);
  res.json({
    token,
    user: publicUser(user),
    emailVerified: Boolean(user.emailVerified),
  });
});

router.post("/logout", async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE];

  if (rawToken) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(rawToken), revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  clearAuthCookies(res);
  res.json({ message: "Logged out" });
});

router.post(
  "/forgot-password",
  authRateLimiter,
  validate(forgotPasswordSchema),
  async (req, res) => {
    const genericMessage = {
      message:
        "If an account with that email exists, a password reset link has been sent.",
    };

    const user = await User.findOne({ email: req.body.email });

    if (user) {
      const now = new Date();
      await PasswordResetToken.updateMany(
        { userId: user._id, usedAt: null },
        { $set: { usedAt: now } }
      );

      const token = generateToken();
      await PasswordResetToken.create({
        userId: user._id,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
      });

      const link = `${clientBaseUrl()}/reset-password?token=${encodeURIComponent(
        token
      )}`;
      await sendMail({
        to: user.email,
        subject: "Reset your CareLink password",
        text: `Reset your CareLink password using this link (valid for 1 hour): ${link}`,
        link,
        token,
        type: "password-reset",
      });
    }

    res.status(200).json(genericMessage);
  }
);

router.post(
  "/reset-password",
  authRateLimiter,
  validate(resetPasswordSchema),
  async (req, res) => {
    const tokenHash = hashToken(req.body.token);
    const now = new Date();
    const record = await PasswordResetToken.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    });

    if (!record) {
      return res
        .status(400)
        .json({ error: "Invalid or expired reset token" });
    }

    const user = await User.findById(record.userId);
    if (!user) {
      return res
        .status(400)
        .json({ error: "Invalid or expired reset token" });
    }

    user.passwordHash = await bcrypt.hash(req.body.password, 10);
    await user.save();

    await PasswordResetToken.updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: now } }
    );
    await RefreshToken.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: now } }
    );

    res.json({ message: "Password reset successful" });
  }
);

router.post(
  "/verify-email",
  validate(verifyEmailSchema),
  async (req, res) => {
    const tokenHash = hashToken(req.body.token);
    const now = new Date();
    const record = await EmailVerificationToken.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    });

    if (!record) {
      return res
        .status(400)
        .json({ error: "Invalid or expired verification token" });
    }

    const user = await User.findById(record.userId);
    if (!user) {
      return res
        .status(400)
        .json({ error: "Invalid or expired verification token" });
    }

    user.emailVerified = true;
    await user.save();

    await EmailVerificationToken.updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: now } }
    );

    res.json({ message: "Email verified successfully" });
  }
);

router.post(
  "/resend-verification",
  authRateLimiter,
  validate(resendVerificationSchema),
  async (req, res) => {
    let user = null;

    if (req.body.email) {
      user = await User.findOne({ email: req.body.email });
    } else {
      const token = getTokenFromRequest(req);
      if (token) {
        try {
          const payload = jwt.verify(token, process.env.JWT_SECRET);
          user = await User.findById(payload.id);
        } catch {
          user = null;
        }
      }
    }

    if (user && !user.emailVerified) {
      await issueVerificationEmail(user);
    }

    res.status(200).json({
      message:
        "If an account with that email exists, a verification email has been sent.",
    });
  }
);

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).select("emailVerified");
  res.json({ user: req.user, emailVerified: Boolean(user?.emailVerified) });
});

export default router;
