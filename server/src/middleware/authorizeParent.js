import mongoose from "mongoose";
import Parent from "../models/Parent.js";

export async function authorizeParent(req, res, next) {
  const parentId = req.params.parentId || req.params.id;

  if (!mongoose.isValidObjectId(parentId)) {
    return res.status(400).json({ error: "Invalid parent id" });
  }

  const parent = await Parent.findById(parentId);

  if (!parent) {
    return res.status(404).json({ error: "Parent not found" });
  }

  const userId = req.user?.id;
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
