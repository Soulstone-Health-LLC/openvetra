import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const paymentSchema = new mongoose.Schema(
  {
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: [true, "Client is required"],
    },
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
    },
    location_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: [true, "Location is required"],
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
    },
    payment_method: {
      type: String,
      required: [true, "Payment method is required"],
      enum: {
        values: ["cash", "check", "credit card", "debit card", "other"],
        message: "Invalid payment method",
      },
    },
    payment_date: {
      type: Date,
      required: [true, "Payment date is required"],
    },
    check_number: {
      type: String,
      trim: true,
    },
    card_last_four: {
      type: String,
      trim: true,
      maxlength: [4, "Card last four cannot exceed 4 characters"],
    },
    received_by: {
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
        values: ["recorded", "voided", "in error"],
        message: "Invalid status",
      },
      default: "recorded",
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

paymentSchema.plugin(auditLogPlugin);

// ── Performance indexes ───────────────────────────────────────────────────────
paymentSchema.index({ payment_date: -1 });
paymentSchema.index({ client_id: 1 });
paymentSchema.index({ status: 1 });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
