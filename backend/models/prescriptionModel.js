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

// ─── COMPUTED FIELDS ─────────────────────────────────────────────────────────
prescriptionSchema.pre("save", async function () {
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
prescriptionSchema.index({ start_date: -1 });
prescriptionSchema.index({ patient_id: 1 });
prescriptionSchema.index({ status: 1 });

const Prescription = mongoose.model("Prescription", prescriptionSchema);

export default Prescription;
