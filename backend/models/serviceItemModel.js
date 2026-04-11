import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const serviceItemSchema = new mongoose.Schema(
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
    service_name: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      maxlength: [200, "Service name cannot exceed 200 characters"],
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
        values: ["recorded", "in error"],
        message: "Invalid status",
      },
      default: "recorded",
    },
    notes: {
      type: String,
      trim: true,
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

// ─── COMPUTED FIELDS ─────────────────────────────────────────────────────────
serviceItemSchema.pre("save", async function () {
  const qty = this.quantity ?? 1;
  const price = this.unit_price ?? 0;
  const rate = this.is_taxable ? (this.tax_rate ?? 0) : 0;
  this.tax_amount = qty * price * (rate / 100);
  this.total_amount = qty * price + this.tax_amount;
  if (this.isModified("status") && this.status === "in error") {
    this.is_posted = false;
  }
});

serviceItemSchema.plugin(auditLogPlugin);

const ServiceItem = mongoose.model("ServiceItem", serviceItemSchema);

export default ServiceItem;
