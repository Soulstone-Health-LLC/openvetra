import asyncHandler from "express-async-handler";
import bcrypt from "bcryptjs";
import User from "../models/userModel.js";
import Person from "../models/personModel.js";
import generateToken from "../utils/generateToken.js";

const BCRYPT_ROUNDS = 10;

// ─── REGISTER USER ────────────────────────────────────────────────────────────
// @desc    Self-registration for pet owners via the portal
// @route   POST /api/v1/users/register
// @access  Public
// NOTE:    app_role and is_active are not accepted from the request body.
//          All self-registered accounts are created as "pet owner" and active.
//          Staff accounts must be created by an admin via POST /api/v1/users/.
const registerUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Check if password input is present
  if (!password) {
    res.status(400);
    throw new Error("Password is required");
  }

  // Check if user already exists
  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error("User already exists");
  }

  // Hash the password with a unique salt per user
  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  // Create new user — role and active status are not caller-controlled
  const user = await User.create({
    email,
    password_hash: hashedPassword,
    is_active: true,
    app_role: "pet_owner",
  });

  if (user) {
    generateToken(res, user._id);

    res.status(201).json({
      _id: user._id,
      email: user.email,
      is_active: user.is_active,
      app_role: user.app_role,
      staff_role: null,
    });
  } else {
    res.status(400);
    throw new Error("Invalid user data");
  }
});

// ─── CREATE USER (ADMIN) ──────────────────────────────────────────────────────
// @desc    Admin creates a new user account with a specified role
// @route   POST /api/v1/users/
// @access  Admin
const createUser = asyncHandler(async (req, res) => {
  const { email, password, app_role, is_active } = req.body;

  if (!password) {
    res.status(400);
    throw new Error("Password is required");
  }

  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error("User already exists");
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const user = new User({
    email,
    password_hash: hashedPassword,
    is_active: is_active !== undefined ? is_active : true,
    app_role: app_role || "pet_owner",
  });
  user._changedBy = req.user._id;
  await user.save();

  res.status(201).json({
    _id: user._id,
    email: user.email,
    is_active: user.is_active,
    app_role: user.app_role,
  });
});

// ─── AUTHENTICATE USER ─────────────────────────────────────────────────────
// @desc    Auth user & get token
// @route   POST /api/v1/users/auth
// @access  Public
const authUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });

  if (user && user.is_active === false) {
    res.status(403);
    throw new Error(
      "This account has been deactivated. Please contact your administrator.",
    );
  }

  if (
    user &&
    user.is_active === true &&
    (await bcrypt.compare(password, user.password_hash))
  ) {
    generateToken(res, user._id);
    const person = await Person.findOne({ user_id: user._id })
      .select("staff_role")
      .lean();
    res.json({
      _id: user._id,
      email: user.email,
      is_active: user.is_active,
      app_role: user.app_role,
      staff_role: person?.staff_role ?? null,
    });
  } else {
    res.status(401);
    throw new Error("Invalid email or password");
  }
});

// ─── GET USER PROFILE ───────────────────────────────────────────────────────
// @desc    Get user profile
// @route   GET /api/v1/users/profile
// @access  Private
const userProfile = asyncHandler(async (req, res) => {
  // req.user is already populated by passport-jwt (without password_hash)
  res.json(req.user);
});

// ─── LOGOUT USER ──────────────────────────────────────────────────────────────
// @desc    Clear JWT cookie and log out
// @route   POST /api/v1/users/logout
// @access  Private
const logoutUser = asyncHandler(async (req, res) => {
  res.cookie("jwt", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: new Date(0),
  });

  res.status(200).json({ message: "Logged out successfully" });
});

// ─── LIST ALL USERS ───────────────────────────────────────────────────────────
// @desc    Get all user accounts
// @route   GET /api/v1/users/
// @access  Admin
const getUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.app_role) {
    const roles = req.query.app_role
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);
    if (roles.length === 1) filter.app_role = roles[0];
    else if (roles.length > 1) filter.app_role = { $in: roles };
  }

  const users = await User.find(filter)
    .select("-password_hash")
    .sort({ createdAt: -1 });

  res.status(200).json(users);
});

// ─── GET USER BY ID ───────────────────────────────────────────────────────────
// @desc    Get a single user account by ID
// @route   GET /api/v1/users/:id
// @access  Admin
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-password_hash");

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  res.status(200).json(user);
});

// ─── UPDATE USER ──────────────────────────────────────────────────────────────
// @desc    Update a user's email or role (admin only)
// @route   PUT /api/v1/users/:id
// @access  Admin
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  const { email, app_role } = req.body;

  if (email !== undefined) user.email = email;
  if (app_role !== undefined) user.app_role = app_role;

  user._changedBy = req.user._id;
  await user.save();

  res.status(200).json({
    _id: user._id,
    email: user.email,
    is_active: user.is_active,
    app_role: user.app_role,
  });
});

// ─── ACTIVATE USER ────────────────────────────────────────────────────────────
// @desc    Activate a user account
// @route   PUT /api/v1/users/:id/activate
// @access  Admin
const activateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  user.is_active = true;
  user._changedBy = req.user._id;
  await user.save();

  res.status(200).json({
    _id: user._id,
    email: user.email,
    is_active: user.is_active,
    app_role: user.app_role,
  });
});

// ─── DEACTIVATE USER ──────────────────────────────────────────────────────────
// @desc    Deactivate a user account (accounts are never permanently deleted)
// @route   PUT /api/v1/users/:id/deactivate
// @access  Admin
const deactivateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  user.is_active = false;
  user._changedBy = req.user._id;
  await user.save();

  res.status(200).json({
    _id: user._id,
    email: user.email,
    is_active: user.is_active,
    app_role: user.app_role,
  });
});

// ─── ADMIN CHANGE USER PASSWORD ─────────────────────────────────────────────
// @desc    Admin sets a new password for any user (no current password required)
// @route   PUT /api/v1/users/:id/password
// @access  Admin
const adminChangePassword = asyncHandler(async (req, res) => {
  const { new_password } = req.body;

  if (!new_password) {
    res.status(400);
    throw new Error("new_password is required");
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  user.password_hash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
  user.password_changed_at = new Date();
  user._changedBy = req.user._id;
  await user.save();

  res.status(200).json({ message: "Password updated successfully" });
});

// ─── CHANGE OWN PASSWORD ─────────────────────────────────────────────────────
// @desc    Change authenticated user's own password
// @route   PUT /api/v1/users/auth/password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;

  if (!current_password || !new_password) {
    res.status(400);
    throw new Error("current_password and new_password are required");
  }

  const user = await User.findById(req.user._id);

  const isMatch = await bcrypt.compare(current_password, user.password_hash);
  if (!isMatch) {
    res.status(400);
    throw new Error("Current password is incorrect");
  }

  user.password_hash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
  user.password_changed_at = new Date();
  user._changedBy = req.user._id;
  await user.save();

  res.status(200).json({ message: "Password updated successfully" });
});

export {
  registerUser,
  createUser,
  authUser,
  logoutUser,
  userProfile,
  changePassword,
  adminChangePassword,
  getUsers,
  getUserById,
  updateUser,
  activateUser,
  deactivateUser,
};
