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
    app_role: {
      type: String,
      enum: {
        values: ["admin", "staff", "pet_owner"],
        message:
          '"{VALUE}" is not supported; only "admin", "staff", or "pet_owner" are allowed.',
      },
      default: "pet_owner",
    },

    // ─── PASSWORD TRACKING ───────────────────────────────────────────────────
    password_changed_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// ─── PLUGINS ──────────────────────────────────────────────────────────────────
userSchema.plugin(auditLogPlugin);

export default mongoose.model("User", userSchema);
