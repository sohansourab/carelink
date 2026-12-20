import mongoose from "mongoose";
import { isValidTimeZone } from "../utils/schedule.js";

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
    timezone: {
      type: String,
      default: "UTC",
      trim: true,
      validate: {
        validator: isValidTimeZone,
        message: "Invalid IANA timezone",
      },
    },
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
