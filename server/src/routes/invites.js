import express from "express";
import HelperInvite from "../models/HelperInvite.js";
import Parent from "../models/Parent.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

async function findInvite(token) {
  return HelperInvite.findOne({ token }).populate("parentId", "name");
}

router.get("/:token", async (req, res) => {
  const invite = await findInvite(req.params.token);

  if (!invite || !invite.parentId) {
    return res.status(404).json({ error: "Invite not found" });
  }

  const now = new Date();
  const used = Boolean(invite.usedAt);
  const expired = invite.expiresAt <= now;
  const status = used ? "used" : expired ? "expired" : "valid";

  res.json({
    valid: status === "valid",
    status,
    parentName: invite.parentId.name,
    parent: { name: invite.parentId.name },
    email: invite.email || null,
    expiresAt: invite.expiresAt,
  });
});

router.post("/:token/accept", requireAuth, async (req, res) => {
  if (req.user.role !== "helper") {
    return res.status(403).json({ error: "Only helpers can accept invites" });
  }

  const invite = await findInvite(req.params.token);

  if (!invite || !invite.parentId) {
    return res.status(404).json({ error: "Invite not found" });
  }

  if (invite.usedAt) {
    return res.status(400).json({ error: "Invite has already been used" });
  }

  const now = new Date();
  if (invite.expiresAt <= now) {
    return res.status(400).json({ error: "Invite has expired" });
  }

  const claimed = await HelperInvite.findOneAndUpdate(
    {
      _id: invite._id,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  );

  if (!claimed) {
    return res.status(400).json({ error: "Invite is no longer valid" });
  }

  const parent = await Parent.findByIdAndUpdate(
    invite.parentId._id,
    { $addToSet: { helperIds: req.user.id } },
    { returnDocument: "after" }
  );

  if (!parent) {
    return res.status(404).json({ error: "Parent not found" });
  }

  res.json({ success: true, parent });
});

export default router;
