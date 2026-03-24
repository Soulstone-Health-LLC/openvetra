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
