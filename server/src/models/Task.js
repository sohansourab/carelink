import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", required: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ["medicine", "doctor"], required: true },
    dueAt: { type: Date, required: true },
    status: { type: String, enum: ["pending", "completed"], default: "pending" },
    repeatDaily: { type: Boolean, default: false },
    pillCount: { type: Number, min: 0 },
    refillThreshold: { type: Number, min: 0 },
    completedAt: Date,
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    completionNote: { type: String, trim: true },
  },
  { timestamps: true }
);

export default mongoose.model("Task", taskSchema);
