import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import CareNote from "../models/CareNote.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authorizeParent } from "../middleware/authorizeParent.js";

const router = express.Router();

const createNoteSchema = z.object({
  body: z.string().trim().min(1),
});

const listNotesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  before: z.iso.datetime({ offset: true }).optional(),
});

const DEFAULT_PAGE_LIMIT = 10;

function parsePagination(req, res) {
  const result = listNotesQuerySchema.safeParse(req.query);

  if (!result.success) {
    const details = result.error.issues.map(({ path, message }) => ({
      path: path.join("."),
      message,
    }));
    res.status(400).json({ error: "Validation failed", details });
    return null;
  }

  return result.data;
}

router.use(requireAuth);

router.get("/:parentId/notes", authorizeParent, async (req, res) => {
  const filter = { parentId: req.parent._id };
  const isPaginated = ["limit", "page", "before"].some(
    (key) => req.query[key] !== undefined
  );

  if (!isPaginated) {
    const notes = await CareNote.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .populate("authorId", "name role");

    return res.json(notes);
  }

  const query = parsePagination(req, res);
  if (!query) return;

  const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
  const page = query.before ? 1 : query.page ?? 1;

  if (query.before) {
    filter.createdAt = { $lt: new Date(query.before) };
  }

  const notes = await CareNote.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit + 1)
    .populate("authorId", "name role");

  const hasMore = notes.length > limit;
  const pageNotes = hasMore ? notes.slice(0, limit) : notes;
  const lastNote = pageNotes[pageNotes.length - 1];

  res.json({
    notes: pageNotes,
    hasMore,
    page,
    limit,
    nextBefore: hasMore && lastNote ? lastNote.createdAt.toISOString() : null,
  });
});

router.post(
  "/:parentId/notes",
  authorizeParent,
  validate(createNoteSchema),
  async (req, res) => {
    const note = await CareNote.create({
      parentId: req.parent._id,
      authorId: req.user.id,
      body: req.body.body,
    });

    await note.populate("authorId", "name role");

    res.status(201).json(note);
  }
);

router.patch(
  "/:parentId/notes/:noteId",
  authorizeParent,
  validate(createNoteSchema),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.noteId)) {
      return res.status(400).json({ error: "Invalid note id" });
    }

    const note = await CareNote.findOne({
      _id: req.params.noteId,
      parentId: req.parent._id,
    });

    if (!note) {
      return res.status(404).json({ error: "Note not found" });
    }

    if (note.authorId.toString() !== req.user.id) {
      return res.status(403).json({ error: "Only the note author can edit this note" });
    }

    note.body = req.body.body;
    await note.save();
    await note.populate("authorId", "name role");

    res.json(note);
  }
);

router.delete("/:parentId/notes/:noteId", authorizeParent, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.noteId)) {
    return res.status(400).json({ error: "Invalid note id" });
  }

  const note = await CareNote.findOne({
    _id: req.params.noteId,
    parentId: req.parent._id,
  });

  if (!note) {
    return res.status(404).json({ error: "Note not found" });
  }

  const isAuthor = note.authorId.toString() === req.user.id;
  const isOwner = req.parent.ownerId.toString() === req.user.id;

  if (!isAuthor && !isOwner) {
    return res.status(403).json({ error: "Forbidden" });
  }

  await note.deleteOne();

  res.json({ success: true, noteId: note._id });
});

export default router;
