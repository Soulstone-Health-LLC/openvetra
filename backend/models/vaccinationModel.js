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
    status: {
      type: String,
      enum: {
        values: ["recorded", "in error"],
        message: "Invalid status",
      },
      default: "recorded",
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

vaccinationSchema.index({ due_date: 1 });

// ─── COMPUTED FIELDS ─────────────────────────────────────────────────────────
vaccinationSchema.pre("save", async function () {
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

vaccinationSchema.plugin(auditLogPlugin);

// ── Performance indexes ───────────────────────────────────────────────────────
vaccinationSchema.index({ patient_id: 1 });
vaccinationSchema.index({ administered_at: -1 });
// vaccinationSchema.index({ due_date: 1 }) — already defined above

const Vaccination = mongoose.model("Vaccination", vaccinationSchema);

export default Vaccination;
