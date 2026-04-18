import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const visitSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Patient is required"],
    },
    appointment_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: [true, "Appointment is required"],
    },
    location_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: [true, "Location is required"],
    },
    rendering_provider_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    visit_date: {
      type: Date,
      required: [true, "Visit date is required"],
    },
    chief_complaint: {
      type: String,
      trim: true,
    },
    weight_kg: {
      type: Number,
    },
    temperature_c: {
      type: Number,
    },
    heart_rate_bpm: {
      type: Number,
    },
    respiratory_rate: {
      type: Number,
    },
    subjective: {
      type: String,
      trim: true,
    },
    objective: {
      type: String,
      trim: true,
    },
    assessment: {
      type: String,
      trim: true,
    },
    plan: {
      type: String,
      trim: true,
    },
    additional_notes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: ["in-progress", "signed-off"],
        message: "Invalid status",
      },
      default: "in-progress",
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

visitSchema.plugin(auditLogPlugin);

// ── Performance indexes ───────────────────────────────────────────────────────
visitSchema.index({ visit_date: -1 });
visitSchema.index({ patient_id: 1 });
visitSchema.index({ appointment_id: 1 });
visitSchema.index({ status: 1 });

const Visit = mongoose.model("Visit", visitSchema);

export default Visit;
