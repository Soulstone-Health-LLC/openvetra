import asyncHandler from "express-async-handler";
import Person from "../models/personModel.js";

// ─── CREATE PERSON PROFILE ────────────────────────────────────────────────────
// @desc    Create a person profile for the authenticated user
// @route   POST /api/v1/persons/
// @access  Private
// NOTE:    user_id is always set to the authenticated user's ID.
//          Any user_id supplied in the request body is ignored.
const createPerson = asyncHandler(async (req, res) => {
  const existing = await Person.findOne({ user_id: req.user._id });
  if (existing) {
    res.status(400);
    throw new Error("Person profile already exists for this user");
  }

  const { first_name, middle_name, last_name, suffix, staff_role } = req.body;

  const person = new Person({
    user_id: req.user._id,
    first_name,
    middle_name,
    last_name,
    suffix,
    staff_role: staff_role || undefined,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  person._changedBy = req.user._id;
  await person.save();

  res.status(201).json(person);
});

// ─── GET OWN PROFILE ──────────────────────────────────────────────────────────
// @desc    Get the authenticated user's person profile
// @route   GET /api/v1/persons/profile
// @access  Private
const getOwnProfile = asyncHandler(async (req, res) => {
  const person = await Person.findOne({ user_id: req.user._id });
  if (!person) {
    res.status(404);
    throw new Error("Person profile not found");
  }
  res.json(person);
});

// ─── UPDATE OWN PROFILE ───────────────────────────────────────────────────────
// @desc    Update the authenticated user's person profile
// @route   PUT /api/v1/persons/profile
// @access  Private
const updateOwnProfile = asyncHandler(async (req, res) => {
  const person = await Person.findOne({ user_id: req.user._id });
  if (!person) {
    res.status(404);
    throw new Error("Person profile not found");
  }

  const { first_name, middle_name, last_name, suffix } = req.body;

  if (first_name !== undefined) person.first_name = first_name;
  if (middle_name !== undefined) person.middle_name = middle_name || undefined;
  if (last_name !== undefined) person.last_name = last_name;
  if (suffix !== undefined) person.suffix = suffix || undefined;

  person.updated_by = req.user._id;
  person._changedBy = req.user._id;
  await person.save();

  res.json(person);
});

// ─── GET PERSON BY USER ID ────────────────────────────────────────────────────
// @desc    Get a person profile by their associated user ID
// @route   GET /api/v1/persons/user/:userId
// @access  Private
const getPersonByUserId = asyncHandler(async (req, res) => {
  const person = await Person.findOne({ user_id: req.params.userId });
  if (!person) {
    res.status(404);
    throw new Error("Person profile not found");
  }
  res.json(person);
});

// ─── LIST ALL PERSONS ─────────────────────────────────────────────────────────
// @desc    Get all person profiles
// @route   GET /api/v1/persons/
// @access  Admin, Super User
const getPersons = asyncHandler(async (req, res) => {
  const { staff_role } = req.query;
  const filter = {};
  if (staff_role) filter.staff_role = staff_role;
  const persons = await Person.find(filter).sort({ createdAt: -1 });
  res.json(persons);
});

// ─── GET PERSON BY ID ─────────────────────────────────────────────────────────
// @desc    Get a single person profile by person document ID
// @route   GET /api/v1/persons/:id
// @access  Admin, Super User
const getPersonById = asyncHandler(async (req, res) => {
  const person = await Person.findById(req.params.id);
  if (!person) {
    res.status(404);
    throw new Error("Person not found");
  }
  res.json(person);
});

// ─── ADMIN UPDATE PERSON ──────────────────────────────────────────────────────
// @desc    Admin update of any person profile by person document ID
// @route   PUT /api/v1/persons/:id
// @access  Admin
const updatePersonById = asyncHandler(async (req, res) => {
  const person = await Person.findById(req.params.id);
  if (!person) {
    res.status(404);
    throw new Error("Person not found");
  }

  const { first_name, middle_name, last_name, suffix, staff_role, is_active } = req.body;

  if (first_name !== undefined) person.first_name = first_name;
  if (middle_name !== undefined) person.middle_name = middle_name || undefined;
  if (last_name !== undefined) person.last_name = last_name;
  if (suffix !== undefined) person.suffix = suffix || undefined;
  if (staff_role !== undefined) person.staff_role = staff_role || undefined;
  if (is_active !== undefined) person.is_active = is_active;

  person.updated_by = req.user._id;
  person._changedBy = req.user._id;
  await person.save();

  res.json(person);
});

// ─── ADMIN CREATE PERSON FOR USER ─────────────────────────────────────────────
// @desc    Admin creates a person profile for a specific user by user ID
// @route   POST /api/v1/persons/for-user/:userId
// @access  Admin
const adminCreatePerson = asyncHandler(async (req, res) => {
  const existing = await Person.findOne({ user_id: req.params.userId });
  if (existing) {
    res.status(400);
    throw new Error("Person profile already exists for this user");
  }

  const { first_name, middle_name, last_name, suffix, staff_role } = req.body;

  const person = new Person({
    user_id: req.params.userId,
    first_name,
    middle_name,
    last_name,
    suffix,
    staff_role: staff_role || undefined,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  person._changedBy = req.user._id;
  await person.save();

  res.status(201).json(person);
});

export {
  createPerson,
  getOwnProfile,
  updateOwnProfile,
  getPersonByUserId,
  getPersons,
  getPersonById,
  updatePersonById,
  adminCreatePerson,
};
