import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const appointmentSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Patient is required"],
    },
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: [true, "Client is required"],
    },
    location_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: [true, "Location is required"],
    },
    provider_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Provider is required"],
    },
    scheduled_at: {
      type: Date,
      required: [true, "Scheduled date and time is required"],
    },
    duration_minutes: {
      type: Number,
      default: 30,
    },
    appointment_type: {
      type: String,
      enum: {
        values: [
          "wellness",
          "sick",
          "surgery",
          "dental",
          "follow-up",
          "vaccine",
          "other",
        ],
        message: "Invalid appointment type",
      },
    },
    status: {
      type: String,
      enum: {
        values: [
          "scheduled",
          "confirmed",
          "checked-in",
          "being-seen",
          "checked-out",
          "cancelled",
          "no-show",
        ],
        message: "Invalid status",
      },
      default: "scheduled",
    },
    reason: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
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
  {
    timestamps: true,
  },
);

appointmentSchema.plugin(auditLogPlugin);

// ── Performance indexes ───────────────────────────────────────────────────────
appointmentSchema.index({ scheduled_at: 1 });
appointmentSchema.index({ patient_id: 1 });
appointmentSchema.index({ provider_id: 1 });
appointmentSchema.index({ location_id: 1 });
appointmentSchema.index({ status: 1 });

const Appointment = mongoose.model("Appointment", appointmentSchema);

export default Appointment;
