import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const labResultSchema = new mongoose.Schema(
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
    test_name: {
      type: String,
      required: [true, "Test name is required"],
      trim: true,
      maxlength: [200, "Test name cannot exceed 200 characters"],
    },
    result_value: {
      type: String,
      required: [true, "Result value is required"],
      trim: true,
    },
    unit: {
      type: String,
      trim: true,
    },
    reference_range: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: ["pending", "final", "corrected", "in error"],
        message: "Invalid status",
      },
      default: "pending",
    },
    collected_at: {
      type: Date,
    },
    resulted_at: {
      type: Date,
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
  { timestamps: true },
);

labResultSchema.plugin(auditLogPlugin);

const LabResult = mongoose.model("LabResult", labResultSchema);

export default LabResult;
