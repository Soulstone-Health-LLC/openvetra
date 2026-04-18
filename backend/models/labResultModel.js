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
    unit_price: {
      type: Number,
    },
    billing_quantity: {
      type: Number,
      default: 1,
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
    is_posted: {
      type: Boolean,
      default: false,
    },
    posted_at: {
      type: Date,
    },
    posted_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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

// ─── COMPUTED FIELDS ─────────────────────────────────────────────────────────
labResultSchema.pre("save", async function () {
  if (this.unit_price != null) {
    const qty = this.billing_quantity ?? 1;
    const price = this.unit_price;
    const rate = this.is_taxable ? (this.tax_rate ?? 0) : 0;
    this.tax_amount = qty * price * (rate / 100);
    this.total_amount = qty * price + this.tax_amount;
  }
  if (this.isModified("status") && this.status === "in error") {
    this.is_posted = false;
  }
});

// ── Performance indexes ───────────────────────────────────────────────────────
labResultSchema.index({ resulted_at: -1 });
labResultSchema.index({ patient_id: 1 });
labResultSchema.index({ status: 1 });

const LabResult = mongoose.model("LabResult", labResultSchema);

export default LabResult;
