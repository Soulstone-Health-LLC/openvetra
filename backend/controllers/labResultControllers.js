import asyncHandler from "express-async-handler";
import LabResult from "../models/labResultModel.js";
import Patient from "../models/patientModel.js";
import Charge from "../models/chargeModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";

// ─── CREATE LAB RESULT ────────────────────────────────────────────────────────
// @desc    Create a new lab result
// @route   POST /api/v1/lab-results/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createLabResult = asyncHandler(async (req, res) => {
  const {
    patient_id,
    visit_id,
    location_id,
    test_name,
    result_value,
    unit,
    reference_range,
    status,
    collected_at,
    resulted_at,
    notes,
    unit_price,
    billing_quantity,
    is_taxable,
    tax_rate,
  } = req.body;

  const labResult = new LabResult({
    patient_id,
    visit_id,
    location_id,
    test_name,
    result_value,
    unit,
    reference_range,
    status,
    collected_at,
    resulted_at,
    notes,
    unit_price,
    billing_quantity,
    is_taxable,
    tax_rate,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  labResult._changedBy = req.user._id;
  await labResult.save();

  res.status(201).json(labResult);
});

// ─── LIST ALL LAB RESULTS ─────────────────────────────────────────────────────
// @desc    Get lab results with server-side pagination, filtering, search
// @route   GET /api/v1/lab-results/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResults = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const { search, status } = req.query;

  const initialMatch = {};
  if (status && status !== "all") initialMatch.status = status;

  const pipeline = [
    { $match: initialMatch },
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1 } }],
        as: "patientArr",
      },
    },
    { $addFields: { patient: { $arrayElemAt: ["$patientArr", 0] } } },
    { $project: { patientArr: 0 } },
  ];

  if (search?.trim()) {
    pipeline.push({
      $match: {
        $or: [
          { "patient.name": { $regex: search.trim(), $options: "i" } },
          { test_name: { $regex: search.trim(), $options: "i" } },
        ],
      },
    });
  }

  pipeline.push({ $sort: { resulted_at: -1 } });

  const [result] = await LabResult.aggregate([
    ...pipeline,
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ]);

  const data = result?.data ?? [];
  const total = result?.total[0]?.count ?? 0;

  res.json({ data, total, pages: Math.max(1, Math.ceil(total / limit)), page });
});

// ─── GET LAB RESULT BY ID ─────────────────────────────────────────────────────
// @desc    Get a single lab result by ID
// @route   GET /api/v1/lab-results/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResultById = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);

  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }

  res.json(labResult);
});

// ─── UPDATE LAB RESULT ────────────────────────────────────────────────────────
// @desc    Update a lab result
// @route   PUT /api/v1/lab-results/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateLabResult = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);

  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }

  const {
    visit_id,
    location_id,
    test_name,
    result_value,
    unit,
    reference_range,
    status,
    collected_at,
    resulted_at,
    notes,
    unit_price,
    billing_quantity,
    is_taxable,
    tax_rate,
  } = req.body;

  if (visit_id !== undefined) labResult.visit_id = visit_id || undefined;
  if (location_id !== undefined) labResult.location_id = location_id;
  if (test_name !== undefined) labResult.test_name = test_name;
  if (result_value !== undefined) labResult.result_value = result_value;
  if (unit !== undefined) labResult.unit = unit || undefined;
  if (reference_range !== undefined)
    labResult.reference_range = reference_range || undefined;
  if (status !== undefined) labResult.status = status;
  if (collected_at !== undefined)
    labResult.collected_at = collected_at || undefined;
  if (resulted_at !== undefined)
    labResult.resulted_at = resulted_at || undefined;
  if (notes !== undefined) labResult.notes = notes || undefined;
  if (unit_price !== undefined) labResult.unit_price = unit_price;
  if (billing_quantity !== undefined)
    labResult.billing_quantity = billing_quantity;
  if (is_taxable !== undefined) labResult.is_taxable = is_taxable;
  if (tax_rate !== undefined) labResult.tax_rate = tax_rate;

  const previouslyPosted = labResult.is_posted;
  labResult.updated_by = req.user._id;
  labResult._changedBy = req.user._id;
  await labResult.save();

  // Auto-void the Charge when the lab result is marked in error
  if (previouslyPosted && labResult.status === "in error") {
    const now = new Date();
    await Charge.findOneAndUpdate(
      { source_type: "lab_result", source_id: labResult._id, status: "posted" },
      { status: "voided", voided_at: now, voided_by: req.user._id },
    );
  }

  res.json(labResult);
});

// ─── GET LAB RESULTS BY PATIENT ───────────────────────────────────────────────
// @desc    Get all lab results for a patient
// @route   GET /api/v1/lab-results/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResultsByPatient = asyncHandler(async (req, res) => {
  const labResults = await LabResult.find({
    patient_id: req.params.patientId,
  }).sort({ resulted_at: -1 });
  res.json(labResults);
});

// ─── LIST LAB RESULTS BY VISIT ────────────────────────────────────────────────
// @desc    Get all lab results for a specific visit
// @route   GET /api/v1/lab-results/visit/:visitId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResultsByVisit = asyncHandler(async (req, res) => {
  const labResults = await LabResult.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(labResults);
});

// ─── POST LAB RESULT ───────────────────────────────────────────────────────────────
// @desc    Post a lab result to the billing ledger (creates a Charge)
// @route   PUT /api/v1/lab-results/:id/post
// @access  Admin, Veterinarian, Vet Tech
const postLabResult = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);
  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }
  if (labResult.is_posted) {
    res.status(409);
    throw new Error("Lab result is already posted");
  }
  if (labResult.status === "in error") {
    res.status(400);
    throw new Error("Cannot post a lab result marked as in error");
  }
  if (labResult.unit_price == null) {
    res.status(400);
    throw new Error("unit_price is required to post a lab result");
  }

  const patient = await Patient.findById(labResult.patient_id).select(
    "primary_client_id",
  );
  if (!patient) {
    res.status(400);
    throw new Error("Associated patient not found");
  }

  const now = new Date();
  const charge = await Charge.create({
    client_id: patient.primary_client_id,
    patient_id: labResult.patient_id,
    visit_id: labResult.visit_id,
    location_id: labResult.location_id,
    source_type: "lab_result",
    source_id: labResult._id,
    description: labResult.test_name,
    quantity: labResult.billing_quantity ?? 1,
    unit_price: labResult.unit_price,
    is_taxable: labResult.is_taxable,
    tax_rate: labResult.tax_rate,
    tax_amount: labResult.tax_amount,
    total_amount: labResult.total_amount,
    posted_at: now,
    posted_by: req.user._id,
    created_by: req.user._id,
  });

  labResult.is_posted = true;
  labResult.posted_at = now;
  labResult.posted_by = req.user._id;
  labResult._changedBy = req.user._id;
  await labResult.save();

  res.status(201).json({ labResult, charge });
});

// ─── UNPOST LAB RESULT ────────────────────────────────────────────────────────────
// @desc    Unpost a lab result — voids the Charge
// @route   PUT /api/v1/lab-results/:id/unpost
// @access  Admin
const unpostLabResult = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);
  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }
  if (!labResult.is_posted) {
    res.status(409);
    throw new Error("Lab result is not posted");
  }

  const charge = await Charge.findOne({
    source_type: "lab_result",
    source_id: labResult._id,
    status: "posted",
  });
  if (charge) {
    const hasAllocations = await PaymentAllocation.exists({
      charge_id: charge._id,
    });
    if (hasAllocations) {
      res.status(409);
      throw new Error(
        "Cannot unpost: payment has been allocated against this charge. Remove allocations first.",
      );
    }
  }

  const now = new Date();
  await Charge.findOneAndUpdate(
    { source_type: "lab_result", source_id: labResult._id, status: "posted" },
    { status: "voided", voided_at: now, voided_by: req.user._id },
  );

  labResult.is_posted = false;
  labResult._changedBy = req.user._id;
  await labResult.save();

  res.json(labResult);
});

// ─── DELETE LAB RESULT ────────────────────────────────────────────────────────
// @desc    Delete a lab result; voids its charge if posted
// @route   DELETE /api/v1/lab-results/:id
// @access  Admin
const deleteLabResult = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);
  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }

  if (labResult.is_posted) {
    const charge = await Charge.findOne({
      source_type: "lab_result",
      source_id: labResult._id,
      status: "posted",
    });
    if (charge) {
      const hasAllocations = await PaymentAllocation.exists({
        charge_id: charge._id,
      });
      if (hasAllocations) {
        res.status(409);
        throw new Error(
          "Cannot delete: payment has been allocated against this charge. Remove allocations first.",
        );
      }
      await charge.updateOne({
        status: "voided",
        voided_at: new Date(),
        voided_by: req.user._id,
      });
    }
  }

  labResult._changedBy = req.user._id;
  await labResult.deleteOne();

  res.json({ message: "Lab result deleted" });
});

export {
  createLabResult,
  getLabResults,
  getLabResultById,
  updateLabResult,
  deleteLabResult,
  getLabResultsByPatient,
  getLabResultsByVisit,
  postLabResult,
  unpostLabResult,
};
