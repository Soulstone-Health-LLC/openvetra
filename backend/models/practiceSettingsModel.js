import mongoose from "mongoose";

// Singleton document — only one record ever exists for the instance.
const practiceSettingsSchema = new mongoose.Schema(
  {
    practice_name: {
      type: String,
      trim: true,
      default: "OpenVetra",
    },
    logo_url: {
      type: String,
      trim: true,
      default: null,
    },
    // ── Headquarters contact information ─────────────────────────────────────
    address1: { type: String, trim: true, default: null },
    address2: { type: String, trim: true, default: null },
    city: { type: String, trim: true, default: null },
    state: { type: String, trim: true, default: null },
    zipcode: { type: String, trim: true, default: null },
    phone: { type: String, trim: true, default: null },
    email: { type: String, trim: true, default: null },
    website: { type: String, trim: true, default: null },
    updated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true },
);

const PracticeSettings = mongoose.model(
  "PracticeSettings",
  practiceSettingsSchema,
);

export default PracticeSettings;
