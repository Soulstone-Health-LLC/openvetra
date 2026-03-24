import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const diagnosisSchema = new mongoose.Schema(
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
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    code: {
      type: String,
      trim: true,
    },
    nature: {
      type: String,
      enum: {
        values: ["acute", "chronic", "self-limiting"],
        message: "Invalid nature",
      },
    },
    status: {
      type: String,
      enum: {
        values: ["working", "confirmed", "resolved", "in error"],
        message: "Invalid status",
      },
      default: "working",
    },
    diagnosed_at: {
      type: Date,
      required: [true, "Diagnosed at date is required"],
    },
    resolved_at: {
      type: Date,
    },
    diagnosed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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

diagnosisSchema.plugin(auditLogPlugin);

const Diagnosis = mongoose.model("Diagnosis", diagnosisSchema);

export default Diagnosis;
