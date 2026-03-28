import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const codeCatalogSchema = new mongoose.Schema(
  {
    code_type: {
      type: String,
      required: [true, "Code type is required"],
      enum: {
        values: ["diagnosis", "service", "vaccine", "lab-test", "medication"],
        message: "Invalid code type",
      },
    },
    code: {
      type: String,
      required: [true, "Code is required"],
      trim: true,
      maxlength: [50, "Code cannot exceed 50 characters"],
    },
    system: {
      type: String,
      trim: true,
      maxlength: [50, "System cannot exceed 50 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    amount: {
      type: Number,
    },
    tax_rate: {
      type: Number,
      default: 0,
    },
    effective_from: {
      type: Date,
    },
    effective_to: {
      type: Date,
    },
    // ── vaccine-specific defaults (only used when code_type === "vaccine") ──
    vaccine_manufacturer: {
      type: String,
      trim: true,
      maxlength: [100, "Manufacturer cannot exceed 100 characters"],
    },
    due_interval_days: {
      type: Number,
      min: [1, "Due interval must be at least 1 day"],
    },
    // ── medication-specific defaults (only used when code_type === "medication") ──
    default_dosage: {
      type: String,
      trim: true,
      maxlength: [100, "Default dosage cannot exceed 100 characters"],
    },
    default_frequency: {
      type: String,
      trim: true,
      maxlength: [100, "Default frequency cannot exceed 100 characters"],
    },
    default_route: {
      type: String,
      enum: {
        values: [
          "oral",
          "topical",
          "injectable",
          "ophthalmic",
          "otic",
          "other",
          null,
        ],
        message: "Invalid route",
      },
    },
    default_quantity: {
      type: String,
      trim: true,
      maxlength: [100, "Default quantity cannot exceed 100 characters"],
    },
    default_duration_days: {
      type: Number,
      min: [1, "Default duration must be at least 1 day"],
    },
    default_refills: {
      type: Number,
      min: [0, "Default refills cannot be negative"],
    },
    is_active: {
      type: Boolean,
      default: true,
    },
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true },
);

// ─── UNIQUE CONSTRAINT ────────────────────────────────────────────────────────
// code + code_type + system must be unique (null system treated as empty string)
codeCatalogSchema.index(
  { code: 1, code_type: 1, system: 1 },
  { unique: true, sparse: false },
);

codeCatalogSchema.plugin(auditLogPlugin);

const CodeCatalog = mongoose.model("CodeCatalog", codeCatalogSchema);

export default CodeCatalog;
