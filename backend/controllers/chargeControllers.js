import mongoose from "mongoose";
import Charge from "../models/chargeModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Patient from "../models/patientModel.js";
import ServiceItem from "../models/serviceItemModel.js";
import Vaccination from "../models/vaccinationModel.js";
import LabResult from "../models/labResultModel.js";
import Prescription from "../models/prescriptionModel.js";
import asyncHandler from "express-async-handler";
import AuditLog from "../models/auditLogModel.js";

// ─── HELPERS ─────────────────────────────────────────────────────────────────

async function annotateWithBalance(charges) {
  const chargeIds = charges.map((c) => c._id);
  const allocations = await PaymentAllocation.aggregate([
    { $match: { charge_id: { $in: chargeIds } } },
    { $group: { _id: "$charge_id", allocated: { $sum: "$amount" } } },
  ]);
  const allocMap = Object.fromEntries(
    allocations.map((a) => [a._id.toString(), a.allocated]),
  );
  return charges.map((c) => ({
    ...c,
    remaining_balance:
      (c.total_amount ?? 0) - (allocMap[c._id.toString()] ?? 0),
  }));
}

// ─── CONTROLLERS ─────────────────────────────────────────────────────────────

export const getCharges = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.client_id) filter.client_id = req.query.client_id;
    if (req.query.visit_id) filter.visit_id = req.query.visit_id;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.date_from || req.query.date_to) {
      filter.posted_at = {};
      if (req.query.date_from)
        filter.posted_at.$gte = new Date(req.query.date_from);
      if (req.query.date_to)
        filter.posted_at.$lte = new Date(req.query.date_to + "T23:59:59");
    }

    if (req.query.patient_id) {
      filter.patient_id = req.query.patient_id;
    } else if (req.query.patient_name) {
      const patients = await Patient.find({
        name: { $regex: req.query.patient_name, $options: "i" },
      })
        .select("_id")
        .lean();
      filter.patient_id = { $in: patients.map((p) => p._id) };
    }

    const [charges, total] = await Promise.all([
      Charge.find(filter)
        .sort({ posted_at: -1 })
        .skip(skip)
        .limit(limit)
        .populate("patient_id", "name")
        .lean(),
      Charge.countDocuments(filter),
    ]);

    const result = await annotateWithBalance(charges);
    res.json({ data: result, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

export const getChargeById = async (req, res, next) => {
  try {
    const charge = await Charge.findById(req.params.id).lean();
    if (!charge) {
      return res.status(404).json({ message: "Charge not found" });
    }
    const [annotated] = await annotateWithBalance([charge]);
    res.json(annotated);
  } catch (err) {
    next(err);
  }
};

export const getChargesByClient = async (req, res, next) => {
  try {
    const charges = await Charge.find({
      client_id: req.params.clientId,
    })
      .populate("patient_id", "name")
      .lean();
    const result = await annotateWithBalance(charges);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const getChargesByPatient = async (req, res, next) => {
  try {
    const charges = await Charge.find({
      patient_id: req.params.patientId,
      status: "posted",
    })
      .populate("patient_id", "name")
      .lean();
    const result = await annotateWithBalance(charges);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const getChargesByVisit = async (req, res, next) => {
  try {
    const charges = await Charge.find({
      visit_id: req.params.visitId,
    })
      .populate("patient_id", "name")
      .lean();
    const result = await annotateWithBalance(charges);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

// ─── UNPOSTED ITEMS ───────────────────────────────────────────────────────────
// @desc    Server-side paginated list of all unposted billing items (service
//          items, vaccinations, prescriptions, lab results) across all visits.
//          Supports filtering by patient_name and date range (createdAt).
// @route   GET /api/v1/charges/unposted
// @access  Billing staff
export const getUnpostedItems = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(9999, Math.max(1, parseInt(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    // Common match applied to each collection branch
    const baseMatch = { is_posted: false };
    if (req.query.date_from || req.query.date_to) {
      baseMatch.createdAt = {};
      if (req.query.date_from)
        baseMatch.createdAt.$gte = new Date(req.query.date_from);
      if (req.query.date_to)
        baseMatch.createdAt.$lte = new Date(req.query.date_to + "T23:59:59");
    }
    if (req.query.patient_name) {
      const patients = await Patient.find({
        name: { $regex: req.query.patient_name, $options: "i" },
      })
        .select("_id")
        .lean();
      baseMatch.patient_id = { $in: patients.map((p) => p._id) };
    }

    if (req.query.patient_id) {
      baseMatch.patient_id = new mongoose.Types.ObjectId(req.query.patient_id);
    }

    // Helper: sub-pipeline for $unionWith branches
    const subPipeline = (type, descField) => [
      { $match: baseMatch },
      { $addFields: { _type: type, description: `$${descField}` } },
    ];

    const pipeline = [
      { $match: baseMatch },
      { $addFields: { _type: "service_item", description: "$service_name" } },
      {
        $unionWith: {
          coll: "vaccinations",
          pipeline: subPipeline("vaccination", "vaccine_name"),
        },
      },
      {
        $unionWith: {
          coll: "prescriptions",
          pipeline: subPipeline("prescription", "medication_name"),
        },
      },
      {
        $unionWith: {
          coll: "labresults",
          pipeline: subPipeline("lab_result", "test_name"),
        },
      },
      // Populate patient name for all branches
      {
        $lookup: {
          from: "patients",
          localField: "patient_id",
          foreignField: "_id",
          as: "_patientArr",
        },
      },
      {
        $addFields: {
          patient_id: {
            $let: {
              vars: { p: { $arrayElemAt: ["$_patientArr", 0] } },
              in: { _id: "$$p._id", name: "$$p.name" },
            },
          },
        },
      },
      { $project: { _patientArr: 0 } },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ];

    const [result] = await ServiceItem.aggregate(pipeline);
    const data = result?.data ?? [];
    const total = result?.total[0]?.count ?? 0;

    res.json({ data, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// ─── CORRECT CHARGE ───────────────────────────────────────────────────────────
// @desc    Correct billing fields on a posted charge and its source record.
//          Only allowed when total_amount - allocated == total_amount
//          (i.e., no money has yet been allocated against this charge).
// @route   PATCH /api/v1/charges/:id/correct
// @access  Admin
export const correctCharge = asyncHandler(async (req, res) => {
  const charge = await Charge.findById(req.params.id);
  if (!charge) {
    res.status(404);
    throw new Error("Charge not found");
  }
  if (charge.status !== "posted") {
    res.status(409);
    throw new Error("Only posted charges can be corrected");
  }

  // Block correction if any payment has been allocated against this charge
  const hasAllocations = await PaymentAllocation.exists({
    charge_id: charge._id,
  });
  if (hasAllocations) {
    res.status(409);
    throw new Error(
      "Cannot correct: payment has been allocated against this charge. Remove allocations first.",
    );
  }

  const { quantity, unit_price, is_taxable, tax_rate } = req.body;

  if (unit_price == null || Number(unit_price) <= 0) {
    res.status(400);
    throw new Error("unit_price must be a positive number");
  }

  // Load and update the source record so the pre-save hook recomputes totals
  const sourceModels = {
    service_item: ServiceItem,
    vaccination: Vaccination,
    lab_result: LabResult,
    prescription: Prescription,
  };
  const SourceModel = sourceModels[charge.source_type];
  if (!SourceModel) {
    res.status(400);
    throw new Error("Unknown source_type");
  }

  const sourceDoc = await SourceModel.findById(charge.source_id);
  if (!sourceDoc) {
    res.status(404);
    throw new Error("Source record not found");
  }

  // Apply billing fields — the pre-save hook will recompute tax_amount / total_amount
  const billingQtyField =
    charge.source_type === "service_item" ? "quantity" : "billing_quantity";
  if (quantity != null) sourceDoc[billingQtyField] = quantity;
  sourceDoc.unit_price = unit_price;
  if (is_taxable != null) sourceDoc.is_taxable = is_taxable;
  if (tax_rate != null) sourceDoc.tax_rate = tax_rate;
  sourceDoc.updated_by = req.user._id;
  sourceDoc._changedBy = req.user._id;
  await sourceDoc.save(); // triggers pre-save hook for tax math

  // Sync the charge document with the recomputed values
  const prevTotal = charge.total_amount;
  charge.quantity = sourceDoc[billingQtyField];
  charge.unit_price = sourceDoc.unit_price;
  charge.is_taxable = sourceDoc.is_taxable;
  charge.tax_rate = sourceDoc.tax_rate;
  charge.tax_amount = sourceDoc.tax_amount;
  charge.total_amount = sourceDoc.total_amount;
  charge.updated_by = req.user._id;
  charge._changedBy = req.user._id;
  await charge.save();

  // Write an explicit audit note recording the correction
  await AuditLog.create({
    resource: "Charge",
    resource_id: charge._id,
    action: "correct",
    changed_by: req.user._id,
    changed_at: new Date(),
    changes: [
      {
        field: "total_amount",
        old_value: prevTotal,
        new_value: charge.total_amount,
      },
    ],
  });

  const [annotated] = await annotateWithBalance([charge.toObject()]);
  res.json(annotated);
});
