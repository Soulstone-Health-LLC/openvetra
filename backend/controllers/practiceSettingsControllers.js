import asyncHandler from "express-async-handler";
import PracticeSettings from "../models/practiceSettingsModel.js";

// ─── HELPER — get or initialise the singleton ─────────────────────────────────
const getOrCreate = async () => {
  let settings = await PracticeSettings.findOne();
  if (!settings) {
    settings = await PracticeSettings.create({});
  }
  return settings;
};

// ─── GET PRACTICE SETTINGS ────────────────────────────────────────────────────
// @desc    Get practice settings
// @route   GET /api/v1/practice-settings
// @access  Any authenticated user
const getPracticeSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreate();
  res.json(settings);
});

// ─── UPDATE PRACTICE SETTINGS ─────────────────────────────────────────────────
// @desc    Update practice name and headquarters contact information
// @route   PUT /api/v1/practice-settings
// @access  Admin
const updatePracticeSettings = asyncHandler(async (req, res) => {
  const {
    practice_name,
    address1,
    address2,
    city,
    state,
    zipcode,
    phone,
    email,
    website,
  } = req.body;

  if (practice_name === undefined) {
    res.status(400);
    throw new Error("practice_name is required");
  }

  const settings = await getOrCreate();
  settings.practice_name = practice_name;
  if (address1 !== undefined) settings.address1 = address1 || null;
  if (address2 !== undefined) settings.address2 = address2 || null;
  if (city !== undefined) settings.city = city || null;
  if (state !== undefined) settings.state = state || null;
  if (zipcode !== undefined) settings.zipcode = zipcode || null;
  if (phone !== undefined) settings.phone = phone || null;
  if (email !== undefined) settings.email = email || null;
  if (website !== undefined) settings.website = website || null;
  settings.updated_by = req.user._id;
  await settings.save();
  res.json(settings);
});

// ─── UPLOAD LOGO ──────────────────────────────────────────────────────────────
// @desc    Upload or replace the practice logo
// @route   POST /api/v1/practice-settings/logo
// @access  Admin
const updateLogo = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("A logo file is required");
  }

  const settings = await getOrCreate();
  settings.logo_url = `/uploads/logos/${req.file.filename}`;
  settings.updated_by = req.user._id;
  await settings.save();
  res.json(settings);
});

// ─── CLEAR LOGO ───────────────────────────────────────────────────────────────
// @desc    Remove the practice logo
// @route   DELETE /api/v1/practice-settings/logo
// @access  Admin
const clearLogo = asyncHandler(async (req, res) => {
  const settings = await getOrCreate();
  settings.logo_url = null;
  settings.updated_by = req.user._id;
  await settings.save();
  res.json(settings);
});

// ─── GET PUBLIC BRANDING ─────────────────────────────────────────────────────
// @desc    Return practice name and logo URL for the login page
// @route   GET /api/v1/practice-settings/public
// @access  Public (no authentication required)
const getPublicBranding = asyncHandler(async (_req, res) => {
  const settings = await getOrCreate();
  res.json({
    practice_name: settings.practice_name,
    logo_url: settings.logo_url,
  });
});

export {
  getPracticeSettings,
  updatePracticeSettings,
  updateLogo,
  clearLogo,
  getPublicBranding,
};
