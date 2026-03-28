import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const vaccinationSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Patient is required"],
    },
    visit_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visit",
    },
    location_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: [true, "Location is required"],
    },
    vaccine_name: {
      type: String,
      required: [true, "Vaccine name is required"],
      trim: true,
      maxlength: [100, "Vaccine name cannot exceed 100 characters"],
    },
    manufacturer: {
      type: String,
      trim: true,
      maxlength: [100, "Manufacturer cannot exceed 100 characters"],
    },
    lot_number: {
      type: String,
      trim: true,
    },
    serial_number: {
      type: String,
      trim: true,
    },
    administered_at: {
      type: Date,
      required: [true, "Administered date is required"],
    },
    expiration_date: {
      type: Date,
    },
    due_date: {
      type: Date,
    },
    administered_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    notes: {
      type: String,
      trim: true,
    },
    hidden_from_overdue: {
      type: Boolean,
      default: false,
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

vaccinationSchema.index({ due_date: 1 });

vaccinationSchema.plugin(auditLogPlugin);

const Vaccination = mongoose.model("Vaccination", vaccinationSchema);

export default Vaccination;
