import mongoose from "mongoose";

const emergencyContactSchema = new mongoose.Schema(
  {
    name: String,
    phone: String,
    relation: String,
  },
  { _id: false }
);

const parentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    age: Number,
    emergencyContacts: [emergencyContactSchema],
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    helperIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model("Parent", parentSchema);
