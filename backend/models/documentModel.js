import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const documentSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
    },
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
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
    file_name: {
      type: String,
      required: [true, "File name is required"],
      trim: true,
    },
    file_type: {
      type: String,
      required: [true, "File type is required"],
      trim: true,
    },
    file_url: {
      type: String,
      required: [true, "File URL is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: {
        values: [
          "consent form",
          "referral",
          "lab report",
          "imaging",
          "vaccination certificate",
          "prior records",
          "other",
        ],
        message: "Invalid document category",
      },
    },
    notes: {
      type: String,
      trim: true,
    },
    uploaded_by: {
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

documentSchema.plugin(auditLogPlugin);

const Document = mongoose.model("Document", documentSchema);

export default Document;
