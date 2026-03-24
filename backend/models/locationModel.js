import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const locationSchema = new mongoose.Schema(
  {
    // ─── IDENTITY ─────────────────────────────────────────────────────────────
    name: {
      type: String,
      required: [true, "Location name is required"],
      unique: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
      trim: true,
    },

    // ─── ADDRESS ──────────────────────────────────────────────────────────────
    address_line1: {
      type: String,
      required: [true, "Address line 1 is required"],
      maxlength: [100, "Address line 1 cannot exceed 100 characters"],
      trim: true,
    },
    address_line2: {
      type: String,
      maxlength: [100, "Address line 2 cannot exceed 100 characters"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      maxlength: [100, "City cannot exceed 100 characters"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      maxlength: [2, "State must be a 2-character US abbreviation"],
      uppercase: true,
      trim: true,
    },
    zip_code: {
      type: String,
      required: [true, "Zip code is required"],
      maxlength: [10, "Zip code cannot exceed 10 characters"],
      trim: true,
    },

    // ─── CONTACT ──────────────────────────────────────────────────────────────
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },

    // ─── STATUS ───────────────────────────────────────────────────────────────
    is_active: {
      type: Boolean,
      default: true,
    },

    // ─── AUDIT FIELDS ─────────────────────────────────────────────────────────
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

// ─── PLUGINS ──────────────────────────────────────────────────────────────────
locationSchema.plugin(auditLogPlugin);

export default mongoose.model("Location", locationSchema);
