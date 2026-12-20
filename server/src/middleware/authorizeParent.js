import mongoose from "mongoose";
import Parent from "../models/Parent.js";

export async function authorizeParent(req, res, next) {
  const userId = req.user?.id;

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(401).json({ error: "Invalid user id" });
  }

  const parentId = req.params.parentId;

  if (!mongoose.isValidObjectId(parentId)) {
    return res.status(400).json({ error: "Invalid parent id" });
  }

  const parent = await Parent.findById(parentId);

  if (!parent) {
    return res.status(404).json({ error: "Parent not found" });
  }

  const isOwner = parent.ownerId.toString() === userId;
  const isHelper = parent.helperIds.some((id) => id.toString() === userId);

  if (!isOwner && !isHelper) {
    return res.status(403).json({ error: "Forbidden" });
  }

  req.parent = parent;
  next();
}

export function requireOwner(req, res, next) {
  if (req.user?.role !== "owner") {
    return res.status(403).json({ error: "Owner access required" });
  }
  next();
}
