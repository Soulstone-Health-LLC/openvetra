import asyncHandler from "express-async-handler";
import bcrypt from "bcryptjs";
import Client from "../models/clientModel.js";
import Patient from "../models/patientModel.js";
import User from "../models/userModel.js";

const BCRYPT_ROUNDS = 10;

// ─── CREATE CLIENT ────────────────────────────────────────────────────────────
// @desc    Create a new client record
// @route   POST /api/v1/clients/
// @access  Admin, Super User, Receptionist
const createClient = asyncHandler(async (req, res) => {
  const {
    first_name,
    last_name,
    email,
    phone,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
    notes,
  } = req.body;

  const client = new Client({
    first_name,
    last_name,
    email,
    phone,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  client._changedBy = req.user._id;
  await client.save();

  res.status(201).json(client);
});

// ─── LIST ALL CLIENTS ─────────────────────────────────────────────────────────
// @desc    Get client records with server-side pagination, filtering, search
// @route   GET /api/v1/clients/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getClients = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(2000, Math.max(1, parseInt(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const { search, status } = req.query;

  // Build filter on indexed fields
  const filter = {};
  if (status === "active") filter.is_active = true;
  else if (status === "inactive") filter.is_active = false;

  // Text search across first+last name, email, phone
  if (search?.trim()) {
    const q = search.trim();
    filter.$or = [
      { first_name: { $regex: q, $options: "i" } },
      { last_name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
    ];
  }

  const [clients, total] = await Promise.all([
    Client.find(filter)
      .sort({ last_name: 1, first_name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Client.countDocuments(filter),
  ]);

  // Patient counts scoped to just this page's clients
  const clientIds = clients.map((c) => c._id);
  let countMap = {};
  if (clientIds.length > 0) {
    const counts = await Patient.aggregate([
      {
        $match: {
          $or: [
            { primary_client_id: { $in: clientIds } },
            { additional_client_ids: { $in: clientIds } },
          ],
        },
      },
      {
        $facet: {
          primary: [{ $group: { _id: "$primary_client_id", n: { $sum: 1 } } }],
          additional: [
            { $unwind: "$additional_client_ids" },
            { $group: { _id: "$additional_client_ids", n: { $sum: 1 } } },
          ],
        },
      },
    ]);
    for (const { _id, n } of counts[0]?.primary ?? []) {
      countMap[String(_id)] = (countMap[String(_id)] ?? 0) + n;
    }
    for (const { _id, n } of counts[0]?.additional ?? []) {
      countMap[String(_id)] = (countMap[String(_id)] ?? 0) + n;
    }
  }

  const data = clients.map((c) => ({
    ...c,
    patient_count: countMap[String(c._id)] ?? 0,
  }));

  res.json({ data, total, pages: Math.max(1, Math.ceil(total / limit)), page });
});

// ─── GET CLIENT BY ID ─────────────────────────────────────────────────────────
// @desc    Get a single client record by ID
// @route   GET /api/v1/clients/:id
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getClientById = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);

  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  res.json(client);
});

// ─── UPDATE CLIENT ────────────────────────────────────────────────────────────
// @desc    Update a client record
// @route   PUT /api/v1/clients/:id
// @access  Admin, Super User, Receptionist
const updateClient = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);

  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  const {
    first_name,
    last_name,
    email,
    phone,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
    notes,
  } = req.body;

  if (first_name !== undefined) client.first_name = first_name;
  if (last_name !== undefined) client.last_name = last_name;
  if (email !== undefined) client.email = email;
  if (phone !== undefined) client.phone = phone;
  if (address_line1 !== undefined)
    client.address_line1 = address_line1 || undefined;
  if (address_line2 !== undefined)
    client.address_line2 = address_line2 || undefined;
  if (city !== undefined) client.city = city || undefined;
  if (state !== undefined) client.state = state || undefined;
  if (zip_code !== undefined) client.zip_code = zip_code || undefined;
  if (notes !== undefined) client.notes = notes || undefined;

  client.updated_by = req.user._id;
  client._changedBy = req.user._id;
  await client.save();

  res.json(client);
});

// ─── ACTIVATE CLIENT ──────────────────────────────────────────────────────────
// @desc    Activate a client record
// @route   PUT /api/v1/clients/:id/activate
// @access  Admin
const activateClient = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);

  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  client.is_active = true;
  client.updated_by = req.user._id;
  client._changedBy = req.user._id;
  await client.save();

  res.json(client);
});

// ─── DEACTIVATE CLIENT ────────────────────────────────────────────────────────
// @desc    Deactivate a client record
// @route   PUT /api/v1/clients/:id/deactivate
// @access  Admin
const deactivateClient = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);

  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  client.is_active = false;
  client.updated_by = req.user._id;
  client._changedBy = req.user._id;
  await client.save();

  res.json(client);
});

// ─── INVITE PORTAL ────────────────────────────────────────────────────────────
// @desc    Send pet owner portal invite to client email
// @route   POST /api/v1/clients/:id/invite-portal
// @access  Admin, Super User
const invitePortal = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);

  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  if (!client.email) {
    res.status(400);
    throw new Error("Client does not have an email address on file");
  }

  // Email delivery is not yet implemented; stub returns the target address.
  res.json({
    message: `Portal invite would be sent to ${client.email}`,
    email: client.email,
  });
});

// ─── CREATE PORTAL ACCOUNT ────────────────────────────────────────────────────
// @desc    Admin creates a portal User account and links it to the client
// @route   POST /api/v1/clients/:id/create-portal-account
// @access  Admin, Office Staff
const createPortalAccount = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);
  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }
  if (client.portal_user_id) {
    res.status(400);
    throw new Error("Client already has a portal account");
  }

  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400);
    throw new Error("email and password are required");
  }

  const existingUser = await User.findOne({ email });
  if (existingUser && existingUser.is_active) {
    res.status(400);
    throw new Error("A user account already exists for that email address");
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
  let user;
  if (existingUser) {
    // Reactivate the previously revoked account with the new password
    existingUser.password_hash = hashedPassword;
    existingUser.is_active = true;
    existingUser._changedBy = req.user._id;
    await existingUser.save();
    user = existingUser;
  } else {
    user = new User({
      email,
      password_hash: hashedPassword,
      is_active: true,
      app_role: "pet_owner",
    });
    user._changedBy = req.user._id;
    await user.save();
  }

  client.portal_user_id = user._id;
  client.updated_by = req.user._id;
  client._changedBy = req.user._id;
  await client.save();

  res.status(201).json(client);
});

// ─── REVOKE PORTAL ACCOUNT ────────────────────────────────────────────────────
// @desc    Admin unlinks and deactivates the portal User account for a client
// @route   DELETE /api/v1/clients/:id/portal-account
// @access  Admin
const revokePortalAccount = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);
  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }
  if (!client.portal_user_id) {
    res.status(400);
    throw new Error("Client does not have a portal account");
  }

  const user = await User.findById(client.portal_user_id);
  if (user) {
    user.is_active = false;
    user._changedBy = req.user._id;
    await user.save();
  }

  client.portal_user_id = null;
  client.updated_by = req.user._id;
  client._changedBy = req.user._id;
  await client.save();

  res.json(client);
});

export {
  createClient,
  getClients,
  getClientById,
  updateClient,
  activateClient,
  deactivateClient,
  invitePortal,
  createPortalAccount,
  revokePortalAccount,
};
