import mongoose from "mongoose";
import { auditLogPlugin } from "../utils/auditLogPlugin.js";

const patientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Patient name is required"],
      trim: true,
      maxlength: 50,
    },
    species: {
      type: String,
      required: [true, "Species is required"],
      enum: {
        values: ["canine", "feline", "avian", "exotic", "equine", "other"],
        message: "Invalid species",
      },
    },
    breed: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    sex: {
      type: String,
      enum: {
        values: ["male", "female", "unknown"],
        message: "Invalid sex",
      },
    },
    is_altered: {
      type: Boolean,
      default: false,
    },
    date_of_birth: {
      type: Date,
    },
    approximate_age: {
      type: String,
      trim: true,
    },
    color: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    microchip_number: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    primary_client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: [true, "Primary client is required"],
    },
    additional_client_ids: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Client" }],
      default: [],
    },
    location_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
    },
    is_active: {
      type: Boolean,
      default: true,
    },
    is_deceased: {
      type: Boolean,
      default: false,
    },
    deceased_date: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
    },
    photo_url: {
      type: String,
      default: null,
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
  },
);

patientSchema.plugin(auditLogPlugin);

// ── Performance indexes ───────────────────────────────────────────────────────
patientSchema.index({ name: 1 });
patientSchema.index({ primary_client_id: 1 });
patientSchema.index({ is_active: 1 });
patientSchema.index({ species: 1 });

const Patient = mongoose.model("Patient", patientSchema);

export default Patient;
