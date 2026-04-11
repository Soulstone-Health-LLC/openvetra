import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const chargeSchema = new mongoose.Schema(
  {
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: [true, "Client is required"],
    },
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
    source_type: {
      type: String,
      enum: {
        values: ["service_item", "vaccination", "lab_result", "prescription"],
        message: "Invalid source_type",
      },
      required: [true, "source_type is required"],
    },
    source_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "source_id is required"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    quantity: {
      type: Number,
      default: 1,
    },
    unit_price: {
      type: Number,
      required: [true, "Unit price is required"],
    },
    is_taxable: {
      type: Boolean,
      default: false,
    },
    tax_rate: {
      type: Number,
      default: 0,
    },
    tax_amount: {
      type: Number,
      default: 0,
    },
    total_amount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: {
        values: ["posted", "voided"],
        message: "Invalid status",
      },
      default: "posted",
    },
    posted_at: {
      type: Date,
      required: [true, "posted_at is required"],
    },
    posted_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "posted_by is required"],
    },
    voided_at: {
      type: Date,
    },
    voided_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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

// Prevent double-posting: only one POSTED charge per source document
chargeSchema.index(
  { source_type: 1, source_id: 1 },
  { unique: true, partialFilterExpression: { status: "posted" } },
);
chargeSchema.index({ client_id: 1, status: 1 });
chargeSchema.index({ patient_id: 1, status: 1 });
chargeSchema.index({ visit_id: 1, status: 1 });

chargeSchema.plugin(auditLogPlugin);

const Charge = mongoose.model("Charge", chargeSchema);

export default Charge;
