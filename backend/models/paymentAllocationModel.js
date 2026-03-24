import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const paymentAllocationSchema = new mongoose.Schema(
  {
    payment_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      required: [true, "Payment is required"],
    },
    service_item_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceItem",
      required: [true, "Service item is required"],
    },
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: [true, "Client is required"],
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
    },
    notes: {
      type: String,
      trim: true,
    },
    allocated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    allocated_at: {
      type: Date,
      default: () => new Date(),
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

paymentAllocationSchema.plugin(auditLogPlugin);

const PaymentAllocation = mongoose.model(
  "PaymentAllocation",
  paymentAllocationSchema,
);

export default PaymentAllocation;
