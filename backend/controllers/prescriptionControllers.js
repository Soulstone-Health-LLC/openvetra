import asyncHandler from "express-async-handler";
import Prescription from "../models/prescriptionModel.js";
import Patient from "../models/patientModel.js";
import Charge from "../models/chargeModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";

// ─── CREATE PRESCRIPTION ──────────────────────────────────────────────────────
// @desc    Create a new prescription
// @route   POST /api/v1/prescriptions/
// @access  Admin, Super User, Veterinarian
const createPrescription = asyncHandler(async (req, res) => {
  const {
    patient_id,
    visit_id,
    location_id,
    medication_name,
    dosage,
    frequency,
    route,
    quantity,
    refills,
    start_date,
    end_date,
    prescribed_by,
    notes,
    status,
    unit_price,
    billing_quantity,
    is_taxable,
    tax_rate,
  } = req.body;

  const prescription = new Prescription({
    patient_id,
    visit_id,
    location_id,
    medication_name,
    dosage,
    frequency,
    route,
    quantity,
    refills,
    start_date,
    end_date,
    prescribed_by,
    notes,
    status,
    unit_price,
    billing_quantity,
    is_taxable,
    tax_rate,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.status(201).json(prescription);
});

// ─── LIST ALL PRESCRIPTIONS ───────────────────────────────────────────────────
// @desc    Get prescriptions with server-side pagination, filtering, search
// @route   GET /api/v1/prescriptions/
// @access  Admin, Super User, Veterinarian
const getPrescriptions = asyncHandler(async (req, res) => {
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
          { medication_name: { $regex: search.trim(), $options: "i" } },
        ],
      },
    });
  }

  pipeline.push({ $sort: { start_date: -1 } });

  const [result] = await Prescription.aggregate([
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

// ─── GET PRESCRIPTION BY ID ───────────────────────────────────────────────────
// @desc    Get a single prescription by ID
// @route   GET /api/v1/prescriptions/:id
// @access  Admin, Super User, Veterinarian
const getPrescriptionById = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);

  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  res.json(prescription);
});

// ─── UPDATE PRESCRIPTION ──────────────────────────────────────────────────────
// @desc    Update a prescription
// @route   PUT /api/v1/prescriptions/:id
// @access  Admin, Super User, Veterinarian
const updatePrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);

  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  const {
    visit_id,
    location_id,
    medication_name,
    dosage,
    frequency,
    route,
    quantity,
    refills,
    start_date,
    end_date,
    prescribed_by,
    notes,
    unit_price,
    billing_quantity,
    is_taxable,
    tax_rate,
  } = req.body;

  if (visit_id !== undefined) prescription.visit_id = visit_id || undefined;
  if (location_id !== undefined) prescription.location_id = location_id;
  if (medication_name !== undefined)
    prescription.medication_name = medication_name;
  if (dosage !== undefined) prescription.dosage = dosage;
  if (frequency !== undefined) prescription.frequency = frequency;
  if (route !== undefined) prescription.route = route || undefined;
  if (quantity !== undefined) prescription.quantity = quantity;
  if (refills !== undefined) prescription.refills = refills ?? 0;
  if (start_date !== undefined) prescription.start_date = start_date;
  if (end_date !== undefined) prescription.end_date = end_date || undefined;
  if (prescribed_by !== undefined)
    prescription.prescribed_by = prescribed_by || undefined;
  if (notes !== undefined) prescription.notes = notes || undefined;
  if (unit_price !== undefined) prescription.unit_price = unit_price;
  if (billing_quantity !== undefined)
    prescription.billing_quantity = billing_quantity;
  if (is_taxable !== undefined) prescription.is_taxable = is_taxable;
  if (tax_rate !== undefined) prescription.tax_rate = tax_rate ?? 0;

  prescription.updated_by = req.user._id;
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.json(prescription);
});

// ─── UPDATE PRESCRIPTION STATUS ───────────────────────────────────────────────
// @desc    Update prescription status
// @route   PUT /api/v1/prescriptions/:id/status
// @access  Admin, Super User, Veterinarian
const updatePrescriptionStatus = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);

  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  const { status } = req.body;

  if (!status) {
    res.status(400);
    throw new Error("Status is required");
  }

  prescription.status = status;
  const previouslyPosted = prescription.is_posted;
  prescription.updated_by = req.user._id;
  prescription._changedBy = req.user._id;
  await prescription.save();

  // Auto-void the Charge when the prescription is marked in error
  if (previouslyPosted && prescription.status === "in error") {
    const now = new Date();
    await Charge.findOneAndUpdate(
      {
        source_type: "prescription",
        source_id: prescription._id,
        status: "posted",
      },
      { status: "voided", voided_at: now, voided_by: req.user._id },
    );
  }

  res.json(prescription);
});

// ─── LIST PRESCRIPTIONS BY PATIENT ───────────────────────────────────────────
// @desc    Get all prescriptions for a specific patient
// @route   GET /api/v1/prescriptions/patient/:patientId
// @access  Admin, Super User, Veterinarian
const getPrescriptionsByPatient = asyncHandler(async (req, res) => {
  const prescriptions = await Prescription.find({
    patient_id: req.params.patientId,
  }).sort({ start_date: -1 });
  res.json(prescriptions);
});

// ─── LIST PRESCRIPTIONS BY VISIT ─────────────────────────────────────────────
// @desc    Get all prescriptions for a specific visit
// @route   GET /api/v1/prescriptions/visit/:visitId
// @access  Admin, Super User, Veterinarian
const getPrescriptionsByVisit = asyncHandler(async (req, res) => {
  const prescriptions = await Prescription.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(prescriptions);
});

// ─── POST PRESCRIPTION ────────────────────────────────────────────────────────
// @desc    Post a prescription to the billing ledger (creates a Charge)
// @route   PUT /api/v1/prescriptions/:id/post
// @access  Admin, Veterinarian
const postPrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);
  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }
  if (prescription.is_posted) {
    res.status(409);
    throw new Error("Prescription is already posted");
  }
  if (prescription.status === "in error") {
    res.status(400);
    throw new Error("Cannot post a prescription marked as in error");
  }
  if (prescription.unit_price == null) {
    res.status(400);
    throw new Error("unit_price is required to post a prescription");
  }

  const patient = await Patient.findById(prescription.patient_id).select(
    "primary_client_id",
  );
  if (!patient) {
    res.status(400);
    throw new Error("Associated patient not found");
  }

  const now = new Date();
  const charge = await Charge.create({
    client_id: patient.primary_client_id,
    patient_id: prescription.patient_id,
    visit_id: prescription.visit_id,
    location_id: prescription.location_id,
    source_type: "prescription",
    source_id: prescription._id,
    description: prescription.medication_name,
    quantity: prescription.billing_quantity ?? 1,
    unit_price: prescription.unit_price,
    is_taxable: prescription.is_taxable,
    tax_rate: prescription.tax_rate,
    tax_amount: prescription.tax_amount,
    total_amount: prescription.total_amount,
    posted_at: now,
    posted_by: req.user._id,
    created_by: req.user._id,
  });

  prescription.is_posted = true;
  prescription.posted_at = now;
  prescription.posted_by = req.user._id;
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.status(201).json({ prescription, charge });
});

// ─── UNPOST PRESCRIPTION ──────────────────────────────────────────────────────
// @desc    Unpost a prescription — voids the Charge
// @route   PUT /api/v1/prescriptions/:id/unpost
// @access  Admin
const unpostPrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);
  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }
  if (!prescription.is_posted) {
    res.status(409);
    throw new Error("Prescription is not posted");
  }

  const charge = await Charge.findOne({
    source_type: "prescription",
    source_id: prescription._id,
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
    {
      source_type: "prescription",
      source_id: prescription._id,
      status: "posted",
    },
    { status: "voided", voided_at: now, voided_by: req.user._id },
  );

  prescription.is_posted = false;
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.json(prescription);
});

// ─── DELETE PRESCRIPTION ──────────────────────────────────────────────────────
// @desc    Delete a prescription; voids its charge if posted
// @route   DELETE /api/v1/prescriptions/:id
// @access  Admin
const deletePrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);
  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  if (prescription.is_posted) {
    const charge = await Charge.findOne({
      source_type: "prescription",
      source_id: prescription._id,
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

  prescription._changedBy = req.user._id;
  await prescription.deleteOne();

  res.json({ message: "Prescription deleted" });
});

export {
  createPrescription,
  getPrescriptions,
  getPrescriptionById,
  updatePrescription,
  updatePrescriptionStatus,
  deletePrescription,
  getPrescriptionsByPatient,
  getPrescriptionsByVisit,
  postPrescription,
  unpostPrescription,
};
