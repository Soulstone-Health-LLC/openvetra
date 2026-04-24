import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const personSchema = new mongoose.Schema(
  {
    // ─── IDENTITY ────────────────────────────────────────────────────────────
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "user_id is required"],
      unique: true,
    },

    // ─── NAME ─────────────────────────────────────────────────────────────────
    first_name: {
      type: String,
      required: [true, "First name is required"],
      maxlength: [50, "First name cannot exceed 50 characters"],
      trim: true,
    },
    middle_name: {
      type: String,
      maxlength: [50, "Middle name cannot exceed 50 characters"],
      trim: true,
    },
    last_name: {
      type: String,
      required: [true, "Last name is required"],
      maxlength: [50, "Last name cannot exceed 50 characters"],
      trim: true,
    },
    suffix: {
      type: String,
      enum: {
        values: [
          "Jr.",
          "Sr.",
          "II",
          "III",
          "IV",
          "V",
          "DVM",
          "VMD",
          "CVT",
          "RVT",
        ],
        message: '"{VALUE}" is not a valid suffix',
      },
    },
    // ─── AVATAR ────────────────────────────────────────────────────────────────
    avatar_url: {
      type: String,
      default: null,
    },

    // ─── PROFESSIONAL ROLE ────────────────────────────────────────────────────
    staff_role: {
      type: String,
      enum: {
        values: ["veterinarian", "vet tech", "office staff"],
        message:
          '"{VALUE}" is not a valid staff role; only "veterinarian", "vet tech", or "office staff" are allowed.',
      },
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
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// ─── VIRTUALS ─────────────────────────────────────────────────────────────────

// full_name: "John Michael Doe, DVM"
personSchema.virtual("full_name").get(function () {
  const parts = [this.first_name];
  if (this.middle_name) parts.push(this.middle_name);
  parts.push(this.last_name);
  const name = parts.join(" ");
  return this.suffix ? `${name}, ${this.suffix}` : name;
});

// display_name: "John Doe, DVM"
personSchema.virtual("display_name").get(function () {
  const name = `${this.first_name} ${this.last_name}`;
  return this.suffix ? `${name}, ${this.suffix}` : name;
});

// ─── PLUGINS ──────────────────────────────────────────────────────────────────
personSchema.plugin(auditLogPlugin);

export default mongoose.model("Person", personSchema);
