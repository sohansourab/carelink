import express from "express";
import { z } from "zod";
import CareNote from "../models/CareNote.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authorizeParent } from "../middleware/authorizeParent.js";

const router = express.Router();

const createNoteSchema = z.object({
  body: z.string().trim().min(1),
});

router.use(requireAuth);

router.get("/:parentId/notes", authorizeParent, async (req, res) => {
  const notes = await CareNote.find({ parentId: req.parent._id })
    .sort({ createdAt: -1 })
    .populate("authorId", "name role");

  res.json(notes);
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

export default router;
