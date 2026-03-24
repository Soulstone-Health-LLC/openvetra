import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const prescriptionSchema = new mongoose.Schema(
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
    medication_name: {
      type: String,
      required: [true, "Medication name is required"],
      trim: true,
      maxlength: [200, "Medication name cannot exceed 200 characters"],
    },
    dosage: {
      type: String,
      required: [true, "Dosage is required"],
      trim: true,
    },
    frequency: {
      type: String,
      required: [true, "Frequency is required"],
      trim: true,
    },
    route: {
      type: String,
      enum: {
        values: [
          "oral",
          "topical",
          "injectable",
          "ophthalmic",
          "otic",
          "other",
        ],
        message: "Invalid route",
      },
    },
    quantity: {
      type: String,
      required: [true, "Quantity is required"],
      trim: true,
    },
    refills: {
      type: Number,
      default: 0,
    },
    start_date: {
      type: Date,
      required: [true, "Start date is required"],
    },
    end_date: {
      type: Date,
    },
    prescribed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    notes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: ["active", "completed", "discontinued", "in error"],
        message: "Invalid status",
      },
      default: "active",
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

prescriptionSchema.plugin(auditLogPlugin);

const Prescription = mongoose.model("Prescription", prescriptionSchema);

export default Prescription;
