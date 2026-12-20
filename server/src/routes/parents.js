import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import HelperInvite from "../models/HelperInvite.js";
import Parent from "../models/Parent.js";
import User from "../models/User.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authorizeParent, requireOwner } from "../middleware/authorizeParent.js";
import { isValidTimeZone } from "../utils/schedule.js";

const router = express.Router();

const USER_FIELDS = "name email role";

const timezoneSchema = z
  .string()
  .trim()
  .refine(isValidTimeZone, { message: "Invalid IANA timezone" });

const createParentSchema = z.object({
  name: z.string().trim().min(1),
  age: z.number().min(0).optional(),
  timezone: timezoneSchema.optional(),
  emergencyContacts: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        phone: z.string().trim().min(1),
        relation: z.string().trim().min(1),
      })
    )
    .optional(),
});

const addHelperSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

const createInviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
});

const INVITE_TTL_MS = 48 * 60 * 60 * 1000;

const emergencyContactSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(1),
  relation: z.string().trim().min(1),
});

const updateParentSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    age: z.number().min(0).nullable().optional(),
    timezone: timezoneSchema.optional(),
    emergencyContact: emergencyContactSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

router.use(requireAuth);

router.get("/", async (req, res) => {
  const filter = { $or: [{ ownerId: req.user.id }, { helperIds: req.user.id }] };

  const parents = await Parent.find(filter)
    .populate("ownerId", USER_FIELDS)
    .populate("helperIds", USER_FIELDS);

  res.json(parents);
});

router.post("/", requireOwner, validate(createParentSchema), async (req, res) => {
  const { name, age, timezone, emergencyContacts } = req.body;

  const parent = await Parent.create({
    name,
    age,
    timezone,
    emergencyContacts,
    ownerId: req.user.id,
  });

  res.status(201).json(parent);
});

router.get("/:parentId", authorizeParent, async (req, res) => {
  const parent = await req.parent.populate([
    { path: "ownerId", select: USER_FIELDS },
    { path: "helperIds", select: USER_FIELDS },
  ]);

  res.json(parent);
});

router.patch(
  "/:parentId",
  authorizeParent,
  requireOwner,
  validate(updateParentSchema),
  async (req, res) => {
    const update = {};

    if (req.body.name !== undefined) update.name = req.body.name;
    if (req.body.age !== undefined) update.age = req.body.age;
    if (req.body.timezone !== undefined) update.timezone = req.body.timezone;
    if (req.body.emergencyContact !== undefined) {
      update.emergencyContacts = req.body.emergencyContact
        ? [req.body.emergencyContact]
        : [];
    }

    const parent = await Parent.findByIdAndUpdate(req.parent._id, update, {
      returnDocument: "after",
    })
      .populate("ownerId", USER_FIELDS)
      .populate("helperIds", USER_FIELDS);

    res.json(parent);
  }
);

router.post(
  "/:parentId/invites",
  authorizeParent,
  requireOwner,
  validate(createInviteSchema),
  async (req, res) => {
    const invite = await HelperInvite.create({
      parentId: req.parent._id,
      email: req.body.email,
      createdBy: req.user.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });

    res.status(201).json(invite);
  }
);

router.post(
  "/:parentId/helpers",
  authorizeParent,
  requireOwner,
  validate(addHelperSchema),
  async (req, res) => {
    const helper = await User.findOne({
      email: req.body.email.toLowerCase(),
      role: "helper",
    });

    if (!helper) {
      return res.status(404).json({ error: "Helper not found" });
    }

    const parent = await Parent.findByIdAndUpdate(
      req.parent._id,
      { $addToSet: { helperIds: helper._id } },
      { returnDocument: "after" }
    );

    res.json(parent);
  }
);

router.delete(
  "/:parentId/helpers/:helperId",
  authorizeParent,
  requireOwner,
  async (req, res) => {
    const { helperId } = req.params;

    if (!mongoose.isValidObjectId(helperId)) {
      return res.status(400).json({ error: "Invalid helper id" });
    }

    const parent = await Parent.findByIdAndUpdate(
      req.parent._id,
      { $pull: { helperIds: helperId } },
      { returnDocument: "after" }
    )
      .populate("ownerId", USER_FIELDS)
      .populate("helperIds", USER_FIELDS);

    if (!parent) {
      return res.status(404).json({ error: "Parent not found" });
    }

    res.json(parent);
  }
);

export default router;
