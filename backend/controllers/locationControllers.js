import asyncHandler from "express-async-handler";
import Location from "../models/locationModel.js";

// ─── CREATE LOCATION ──────────────────────────────────────────────────────────
// @desc    Create a new practice location
// @route   POST /api/v1/locations/
// @access  Admin
const createLocation = asyncHandler(async (req, res) => {
  const {
    name,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
    phone,
    email,
  } = req.body;

  const location = new Location({
    name,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
    phone,
    email,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  location._changedBy = req.user._id;
  try {
    await location.save();
  } catch (err) {
    if (err.code === 11000) {
      res.status(400);
      throw new Error("A location with that name already exists");
    }
    throw err;
  }

  res.status(201).json(location);
});

// ─── LIST ALL LOCATIONS ───────────────────────────────────────────────────────
// @desc    Get all practice locations
// @route   GET /api/v1/locations/
// @access  Private
const getLocations = asyncHandler(async (req, res) => {
  const locations = await Location.find({}).sort({ name: 1 });
  res.json(locations);
});

// ─── GET LOCATION BY ID ───────────────────────────────────────────────────────
// @desc    Get a single practice location by ID
// @route   GET /api/v1/locations/:id
// @access  Private
const getLocationById = asyncHandler(async (req, res) => {
  const location = await Location.findById(req.params.id);
  if (!location) {
    res.status(404);
    throw new Error("Location not found");
  }
  res.json(location);
});

// ─── UPDATE LOCATION ──────────────────────────────────────────────────────────
// @desc    Update a practice location
// @route   PUT /api/v1/locations/:id
// @access  Admin
const updateLocation = asyncHandler(async (req, res) => {
  const location = await Location.findById(req.params.id);
  if (!location) {
    res.status(404);
    throw new Error("Location not found");
  }

  const {
    name,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
    phone,
    email,
  } = req.body;

  if (name !== undefined) location.name = name;
  if (address_line1 !== undefined) location.address_line1 = address_line1;
  if (address_line2 !== undefined)
    location.address_line2 = address_line2 || undefined;
  if (city !== undefined) location.city = city;
  if (state !== undefined) location.state = state;
  if (zip_code !== undefined) location.zip_code = zip_code;
  if (phone !== undefined) location.phone = phone || undefined;
  if (email !== undefined) location.email = email || undefined;

  location.updated_by = req.user._id;
  location._changedBy = req.user._id;
  await location.save();

  res.json(location);
});

// ─── ACTIVATE LOCATION ────────────────────────────────────────────────────────
// @desc    Activate a practice location
// @route   PUT /api/v1/locations/:id/activate
// @access  Admin
const activateLocation = asyncHandler(async (req, res) => {
  const location = await Location.findById(req.params.id);
  if (!location) {
    res.status(404);
    throw new Error("Location not found");
  }

  location.is_active = true;
  location.updated_by = req.user._id;
  location._changedBy = req.user._id;
  await location.save();

  res.json(location);
});

// ─── DEACTIVATE LOCATION ──────────────────────────────────────────────────────
// @desc    Deactivate a practice location
// @route   PUT /api/v1/locations/:id/deactivate
// @access  Admin
const deactivateLocation = asyncHandler(async (req, res) => {
  const location = await Location.findById(req.params.id);
  if (!location) {
    res.status(404);
    throw new Error("Location not found");
  }

  location.is_active = false;
  location.updated_by = req.user._id;
  location._changedBy = req.user._id;
  await location.save();

  res.json(location);
});

export {
  createLocation,
  getLocations,
  getLocationById,
  updateLocation,
  activateLocation,
  deactivateLocation,
};
