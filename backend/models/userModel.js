import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const userSchema = new mongoose.Schema(
  {
    // ─── AUTHENTICATION ──────────────────────────────────────────────────────
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address"],
    },
    password_hash: {
      type: String,
      required: [true, "Password is required"],
    },

    // ─── STATUS ──────────────────────────────────────────────────────────────
    is_active: {
      type: Boolean,
      default: true,
    },

    // ─── ROLE ────────────────────────────────────────────────────────────────
    user_role: {
      type: String,
      enum: {
        values: [
          "veterinarian",
          "vet tech",
          "receptionist",
          "super user",
          "admin",
          "pet owner",
        ],
        message:
          "{VALUE} is not supported; only veterinarian, vet tech, receptionist, super user, admin, or pet owner are allowed.",
      },
      default: "pet owner",
    },
  },
  {
    timestamps: true,
  },
);

// ─── PLUGINS ──────────────────────────────────────────────────────────────────
userSchema.plugin(auditLogPlugin);

export default mongoose.model("User", userSchema);
