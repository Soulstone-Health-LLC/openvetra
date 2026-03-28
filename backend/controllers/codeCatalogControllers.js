import asyncHandler from "express-async-handler";
import CodeCatalog from "../models/codeCatalogModel.js";

// ─── CREATE CODE CATALOG ENTRY ────────────────────────────────────────────────
// @desc    Create a new code catalog entry
// @route   POST /api/v1/codes/
// @access  Admin, Super User
const createCodeCatalog = asyncHandler(async (req, res) => {
  const {
    code_type,
    code,
    system,
    description,
    amount,
    tax_rate,
    effective_from,
    effective_to,
    is_active,
    vaccine_manufacturer,
    due_interval_days,
    default_dosage,
    default_frequency,
    default_route,
    default_quantity,
    default_duration_days,
    default_refills,
  } = req.body;

  const entry = new CodeCatalog({
    code_type,
    code,
    system,
    description,
    amount,
    tax_rate,
    effective_from,
    effective_to,
    is_active,
    vaccine_manufacturer: vaccine_manufacturer || undefined,
    due_interval_days: due_interval_days || undefined,
    default_dosage: default_dosage || undefined,
    default_frequency: default_frequency || undefined,
    default_route: default_route || undefined,
    default_quantity: default_quantity || undefined,
    default_duration_days: default_duration_days || undefined,
    default_refills:
      default_refills !== undefined && default_refills !== ""
        ? Number(default_refills)
        : undefined,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  entry._changedBy = req.user._id;
  await entry.save();

  res.status(201).json(entry);
});

// ─── LIST / SEARCH CODE CATALOG ENTRIES ───────────────────────────────────────
// @desc    Get all code catalog entries with optional filters
// @route   GET /api/v1/codes/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
//
// Query params:
//   code_type  — filter by type
//   system     — filter by coding system
//   q          — keyword search across code and description
//   is_active  — default "true"; pass "false" or "all" to change
//   as_of      — ISO date; return codes effective on that date (default: today)
//                pass "all" to skip the date filter entirely
const getCodeCatalogEntries = asyncHandler(async (req, res) => {
  const { code_type, system, q, is_active: isActiveParam, as_of } = req.query;

  const filter = {};

  if (code_type) filter.code_type = code_type;
  if (system) filter.system = system;

  // is_active filter — default: only active entries
  if (isActiveParam === "false") {
    filter.is_active = false;
  } else if (isActiveParam !== "all") {
    filter.is_active = true;
  }
  // isActiveParam === "all" → no is_active filter applied

  // Keyword search across code and description
  if (q) {
    filter.$or = [
      { code: { $regex: q, $options: "i" } },
      { description: { $regex: q, $options: "i" } },
    ];
  }

  // Effective date filter — default: codes effective today
  if (as_of !== "all") {
    const asOfDate = as_of ? new Date(as_of) : new Date();
    // effective_from unset OR <= asOfDate
    // effective_to unset OR >= asOfDate
    filter.$and = [
      {
        $or: [
          { effective_from: { $exists: false } },
          { effective_from: null },
          { effective_from: { $lte: asOfDate } },
        ],
      },
      {
        $or: [
          { effective_to: { $exists: false } },
          { effective_to: null },
          { effective_to: { $gte: asOfDate } },
        ],
      },
    ];
  }

  const entries = await CodeCatalog.find(filter).sort({
    code_type: 1,
    code: 1,
  });
  res.json(entries);
});

// ─── GET CODE CATALOG ENTRY BY ID ─────────────────────────────────────────────
// @desc    Get a single code catalog entry by ID
// @route   GET /api/v1/codes/:id
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getCodeCatalogById = asyncHandler(async (req, res) => {
  const entry = await CodeCatalog.findById(req.params.id);

  if (!entry) {
    res.status(404);
    throw new Error("Code catalog entry not found");
  }

  res.json(entry);
});

// ─── UPDATE CODE CATALOG ENTRY ────────────────────────────────────────────────
// @desc    Update a code catalog entry
// @route   PUT /api/v1/codes/:id
// @access  Admin, Super User
const updateCodeCatalog = asyncHandler(async (req, res) => {
  const entry = await CodeCatalog.findById(req.params.id);

  if (!entry) {
    res.status(404);
    throw new Error("Code catalog entry not found");
  }

  const {
    code_type,
    code,
    system,
    description,
    amount,
    tax_rate,
    effective_from,
    effective_to,
    is_active,
    vaccine_manufacturer,
    due_interval_days,
    default_dosage,
    default_frequency,
    default_route,
    default_quantity,
    default_duration_days,
    default_refills,
  } = req.body;

  if (code_type !== undefined) entry.code_type = code_type;
  if (code !== undefined) entry.code = code;
  if (system !== undefined) entry.system = system || undefined;
  if (description !== undefined) entry.description = description;
  if (amount !== undefined) entry.amount = amount;
  if (tax_rate !== undefined) entry.tax_rate = tax_rate;
  if (effective_from !== undefined)
    entry.effective_from = effective_from || undefined;
  if (effective_to !== undefined)
    entry.effective_to = effective_to || undefined;
  if (is_active !== undefined) entry.is_active = is_active;
  if (vaccine_manufacturer !== undefined)
    entry.vaccine_manufacturer = vaccine_manufacturer || undefined;
  if (due_interval_days !== undefined)
    entry.due_interval_days = due_interval_days || undefined;
  if (default_dosage !== undefined)
    entry.default_dosage = default_dosage || undefined;
  if (default_frequency !== undefined)
    entry.default_frequency = default_frequency || undefined;
  if (default_route !== undefined)
    entry.default_route = default_route || undefined;
  if (default_quantity !== undefined)
    entry.default_quantity = default_quantity || undefined;
  if (default_duration_days !== undefined)
    entry.default_duration_days = default_duration_days || undefined;
  if (default_refills !== undefined)
    entry.default_refills =
      default_refills !== "" ? Number(default_refills) : undefined;

  entry.updated_by = req.user._id;
  entry._changedBy = req.user._id;
  await entry.save();

  res.json(entry);
});

// ─── ACTIVATE CODE CATALOG ENTRY ─────────────────────────────────────────────
// @desc    Activate a code catalog entry
// @route   PUT /api/v1/codes/:id/activate
// @access  Admin
const activateCodeCatalog = asyncHandler(async (req, res) => {
  const entry = await CodeCatalog.findById(req.params.id);

  if (!entry) {
    res.status(404);
    throw new Error("Code catalog entry not found");
  }

  entry.is_active = true;
  entry.updated_by = req.user._id;
  entry._changedBy = req.user._id;
  await entry.save();

  res.json(entry);
});

// ─── DEACTIVATE CODE CATALOG ENTRY ───────────────────────────────────────────
// @desc    Deactivate a code catalog entry
// @route   PUT /api/v1/codes/:id/deactivate
// @access  Admin
const deactivateCodeCatalog = asyncHandler(async (req, res) => {
  const entry = await CodeCatalog.findById(req.params.id);

  if (!entry) {
    res.status(404);
    throw new Error("Code catalog entry not found");
  }

  entry.is_active = false;
  entry.updated_by = req.user._id;
  entry._changedBy = req.user._id;
  await entry.save();

  res.json(entry);
});

// ─── DELETE CODE CATALOG ENTRY ────────────────────────────────────────────────
// @desc    Delete a code catalog entry
// @route   DELETE /api/v1/codes/:id
// @access  Admin
const deleteCodeCatalog = asyncHandler(async (req, res) => {
  const entry = await CodeCatalog.findById(req.params.id);

  if (!entry) {
    res.status(404);
    throw new Error("Code catalog entry not found");
  }

  entry._changedBy = req.user._id;
  await entry.deleteOne();

  res.json({ message: "Code catalog entry deleted" });
});

export {
  createCodeCatalog,
  getCodeCatalogEntries,
  getCodeCatalogById,
  updateCodeCatalog,
  activateCodeCatalog,
  deactivateCodeCatalog,
  deleteCodeCatalog,
};
