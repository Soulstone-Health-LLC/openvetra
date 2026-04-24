import asyncHandler from "express-async-handler";
import LabOrder from "../models/labOrderModel.js";
import Patient from "../models/patientModel.js";
import Charge from "../models/chargeModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";

// ─── CREATE LAB ORDER ────────────────────────────────────────────────────────
// @desc    Create a new lab order
// @route   POST /api/v1/lab-orders/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createLabOrder = asyncHandler(async (req, res) => {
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

  const labOrder = new LabOrder({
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
  labOrder._changedBy = req.user._id;
  await labOrder.save();

  res.status(201).json(labOrder);
});

// ─── LIST ALL LAB ORDERS ─────────────────────────────────────────────────────
// @desc    Get lab orders with server-side pagination, filtering, search
// @route   GET /api/v1/lab-orders/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabOrders = asyncHandler(async (req, res) => {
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

  const [result] = await LabOrder.aggregate([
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

// ─── GET LAB ORDER BY ID ─────────────────────────────────────────────────────
// @desc    Get a single lab order by ID
// @route   GET /api/v1/lab-orders/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabOrderById = asyncHandler(async (req, res) => {
  const labOrder = await LabOrder.findById(req.params.id);

  if (!labOrder) {
    res.status(404);
    throw new Error("Lab order not found");
  }

  res.json(labOrder);
});

// ─── UPDATE LAB ORDER ────────────────────────────────────────────────────────
// @desc    Update a lab order
// @route   PUT /api/v1/lab-orders/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateLabOrder = asyncHandler(async (req, res) => {
  const labOrder = await LabOrder.findById(req.params.id);

  if (!labOrder) {
    res.status(404);
    throw new Error("Lab order not found");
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

  if (visit_id !== undefined) labOrder.visit_id = visit_id || undefined;
  if (location_id !== undefined) labOrder.location_id = location_id;
  if (test_name !== undefined) labOrder.test_name = test_name;
  if (result_value !== undefined) labOrder.result_value = result_value;
  if (unit !== undefined) labOrder.unit = unit || undefined;
  if (reference_range !== undefined)
    labOrder.reference_range = reference_range || undefined;
  if (status !== undefined) labOrder.status = status;
  if (collected_at !== undefined)
    labOrder.collected_at = collected_at || undefined;
  if (resulted_at !== undefined)
    labOrder.resulted_at = resulted_at || undefined;
  if (notes !== undefined) labOrder.notes = notes || undefined;
  if (unit_price !== undefined) labOrder.unit_price = unit_price;
  if (billing_quantity !== undefined)
    labOrder.billing_quantity = billing_quantity;
  if (is_taxable !== undefined) labOrder.is_taxable = is_taxable;
  if (tax_rate !== undefined) labOrder.tax_rate = tax_rate;

  const previouslyPosted = labOrder.is_posted;
  labOrder.updated_by = req.user._id;
  labOrder._changedBy = req.user._id;
  await labOrder.save();

  // Auto-void the Charge when the lab order is marked in error
  if (previouslyPosted && labOrder.status === "in error") {
    const now = new Date();
    await Charge.findOneAndUpdate(
      { source_type: "lab_order", source_id: labOrder._id, status: "posted" },
      { status: "voided", voided_at: now, voided_by: req.user._id },
    );
  }

  res.json(labOrder);
});

// ─── GET LAB ORDERS BY PATIENT ───────────────────────────────────────────────
// @desc    Get all lab orders for a patient
// @route   GET /api/v1/lab-orders/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabOrdersByPatient = asyncHandler(async (req, res) => {
  const labOrders = await LabOrder.find({
    patient_id: req.params.patientId,
  }).sort({ resulted_at: -1 });
  res.json(labOrders);
});

// ─── LIST LAB ORDERS BY VISIT ────────────────────────────────────────────────
// @desc    Get all lab orders for a specific visit
// @route   GET /api/v1/lab-orders/visit/:visitId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabOrdersByVisit = asyncHandler(async (req, res) => {
  const labOrders = await LabOrder.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(labOrders);
});

// ─── POST LAB ORDER ───────────────────────────────────────────────────────────────
// @desc    Post a lab order to the billing ledger (creates a Charge)
// @route   PUT /api/v1/lab-orders/:id/post
// @access  Admin, Veterinarian, Vet Tech
const postLabOrder = asyncHandler(async (req, res) => {
  const labOrder = await LabOrder.findById(req.params.id);
  if (!labOrder) {
    res.status(404);
    throw new Error("Lab order not found");
  }
  if (labOrder.is_posted) {
    res.status(409);
    throw new Error("Lab order is already posted");
  }
  if (labOrder.status === "in error") {
    res.status(400);
    throw new Error("Cannot post a lab order marked as in error");
  }
  if (labOrder.unit_price == null) {
    res.status(400);
    throw new Error("unit_price is required to post a lab order");
  }

  const patient = await Patient.findById(labOrder.patient_id).select(
    "primary_client_id",
  );
  if (!patient) {
    res.status(400);
    throw new Error("Associated patient not found");
  }

  const now = new Date();
  const charge = await Charge.create({
    client_id: patient.primary_client_id,
    patient_id: labOrder.patient_id,
    visit_id: labOrder.visit_id,
    location_id: labOrder.location_id,
    source_type: "lab_order",
    source_id: labOrder._id,
    description: labOrder.test_name,
    quantity: labOrder.billing_quantity ?? 1,
    unit_price: labOrder.unit_price,
    is_taxable: labOrder.is_taxable,
    tax_rate: labOrder.tax_rate,
    tax_amount: labOrder.tax_amount,
    total_amount: labOrder.total_amount,
    posted_at: now,
    posted_by: req.user._id,
    created_by: req.user._id,
  });

  labOrder.is_posted = true;
  labOrder.posted_at = now;
  labOrder.posted_by = req.user._id;
  labOrder._changedBy = req.user._id;
  await labOrder.save();

  res.status(201).json({ labOrder, charge });
});

// ─── UNPOST LAB ORDER ────────────────────────────────────────────────────────────
// @desc    Unpost a lab order — voids the Charge
// @route   PUT /api/v1/lab-orders/:id/unpost
// @access  Admin
const unpostLabOrder = asyncHandler(async (req, res) => {
  const labOrder = await LabOrder.findById(req.params.id);
  if (!labOrder) {
    res.status(404);
    throw new Error("Lab order not found");
  }
  if (!labOrder.is_posted) {
    res.status(409);
    throw new Error("Lab order is not posted");
  }

  const charge = await Charge.findOne({
    source_type: "lab_order",
    source_id: labOrder._id,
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
    { source_type: "lab_order", source_id: labOrder._id, status: "posted" },
    { status: "voided", voided_at: now, voided_by: req.user._id },
  );

  labOrder.is_posted = false;
  labOrder._changedBy = req.user._id;
  await labOrder.save();

  res.json(labOrder);
});

// ─── DELETE LAB ORDER ────────────────────────────────────────────────────────
// @desc    Delete a lab order; voids its charge if posted
// @route   DELETE /api/v1/lab-orders/:id
// @access  Admin
const deleteLabOrder = asyncHandler(async (req, res) => {
  const labOrder = await LabOrder.findById(req.params.id);
  if (!labOrder) {
    res.status(404);
    throw new Error("Lab order not found");
  }

  if (labOrder.is_posted) {
    const charge = await Charge.findOne({
      source_type: "lab_order",
      source_id: labOrder._id,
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

  labOrder._changedBy = req.user._id;
  await labOrder.deleteOne();

  res.json({ message: "Lab order deleted" });
});

export {
  createLabOrder,
  getLabOrders,
  getLabOrderById,
  updateLabOrder,
  deleteLabOrder,
  getLabOrdersByPatient,
  getLabOrdersByVisit,
  postLabOrder,
  unpostLabOrder,
};
