import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const clientSchema = new mongoose.Schema(
  {
    first_name: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
      maxlength: 50,
    },
    last_name: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
      maxlength: 50,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
    },
    address_line1: {
      type: String,
      trim: true,
    },
    address_line2: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    state: {
      type: String,
      trim: true,
    },
    zip_code: {
      type: String,
      trim: true,
    },
    portal_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    is_active: {
      type: Boolean,
      default: true,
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
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

clientSchema.virtual("full_name").get(function () {
  return `${this.first_name} ${this.last_name}`;
});

clientSchema.plugin(auditLogPlugin);

// ── Performance indexes ───────────────────────────────────────────────────────
clientSchema.index({ last_name: 1, first_name: 1 });
clientSchema.index({ is_active: 1 });
clientSchema.index({ email: 1 }, { sparse: true });
clientSchema.index({ phone: 1 }, { sparse: true });

const Client = mongoose.model("Client", clientSchema);

export default Client;
