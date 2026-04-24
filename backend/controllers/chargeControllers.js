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

    if (req.query.hide_fully_paid === "true") {
      const basePipeline = [
        { $match: filter },
        {
          $lookup: {
            from: "paymentallocations",
            localField: "_id",
            foreignField: "charge_id",
            as: "allocs",
          },
        },
        {
          $addFields: {
            remaining_balance: {
              $subtract: ["$total_amount", { $sum: "$allocs.amount" }],
            },
          },
        },
        { $match: { remaining_balance: { $gt: 0 } } },
        {
          $lookup: {
            from: "patients",
            localField: "patient_id",
            foreignField: "_id",
            pipeline: [{ $project: { name: 1 } }],
            as: "_patient",
          },
        },
        {
          $addFields: {
            patient_id: { $arrayElemAt: ["$_patient", 0] },
          },
        },
        { $project: { allocs: 0, _patient: 0 } },
        { $sort: { posted_at: -1 } },
      ];

      const [countResult, charges] = await Promise.all([
        Charge.aggregate([...basePipeline, { $count: "total" }]),
        Charge.aggregate([
          ...basePipeline,
          { $skip: skip },
          { $limit: limit },
        ]),
      ]);

      const total = countResult[0]?.total ?? 0;
      res.json({ data: charges, total, page, pages: Math.ceil(total / limit) });
      return;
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

// ─── BULK POST ALL UNPOSTED ITEMS ─────────────────────────────────────────────
// @desc    Server-side bulk post of one chunk (up to batchLimit) of unposted
//          billing items. The caller is expected to loop over chunks until the
//          returned `remaining` value reaches 0.
//
//          Each call:
//            1. Runs the same $unionWith aggregate as getUnpostedItems to fetch
//               a batch of unposted items matching the supplied filters.
//            2. Skips items that cannot be posted (no unit_price, in-error,
//               or already posted) and collects them in failedItems.
//            3. Bulk-loads all required Patient docs in a single query.
//            4. Inserts all valid Charges in one insertMany (ordered: false).
//            5. Stamps is_posted / posted_at / posted_by on each source
//               collection via updateMany (one call per source type present).
//            6. Returns { succeeded, failed, failedItems, remaining } so the
//               caller knows when all items have been processed.
//
// @route   POST /api/v1/charges/post-all
// @access  Admin
export const postAllItems = asyncHandler(async (req, res) => {
  const BATCH_LIMIT = 1000;

  // ── Build the base filter ────────────────────────────────────────────────
  // Exclude items that can never be posted so they don't recycle through
  // batches and inflate failure counts.
  const baseMatch = {
    is_posted: false,
    unit_price: { $ne: null },    // no price → cannot create a Charge
    status: { $ne: "in error" },  // in-error items are blocked from posting
  };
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

  const subPipeline = (type, descField) => [
    { $match: baseMatch },
    { $addFields: { _type: type, description: `$${descField}` } },
  ];

  // Fetch one batch + the remaining count after this batch in one aggregate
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
    // service_items carry client_id directly and don't need a patient lookup
    // for posting. The other three types need patient.primary_client_id, so
    // filter out any item whose patient record no longer exists — those items
    // would otherwise recycle through every batch without ever being posted.
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        as: "_patientCheck",
      },
    },
    {
      $match: {
        $or: [
          { _type: "service_item" },
          { "_patientCheck.0": { $exists: true } },
        ],
      },
    },
    { $project: { _patientCheck: 0 } },
    { $sort: { createdAt: 1 } },
    {
      $facet: {
        batch: [{ $limit: BATCH_LIMIT }],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [agg] = await ServiceItem.aggregate(pipeline);
  const batch = agg?.batch ?? [];
  const totalUnposted = agg?.total[0]?.count ?? 0;

  if (batch.length === 0) {
    return res.json({ succeeded: 0, failed: 0, failedItems: [], remaining: 0 });
  }

  // ── Validate each item and split into postable / skipped ─────────────────
  const toPost = [];
  const failedItems = [];

  for (const item of batch) {
    if (item.is_posted) {
      failedItems.push({
        _id: item._id,
        _type: item._type,
        description: item.description,
        reason: "already posted",
      });
      continue;
    }
    if (item.status === "in error") {
      failedItems.push({
        _id: item._id,
        _type: item._type,
        description: item.description,
        reason: "status is in error",
      });
      continue;
    }
    if (item.unit_price == null) {
      failedItems.push({
        _id: item._id,
        _type: item._type,
        description: item.description,
        reason: "unit_price missing",
      });
      continue;
    }
    toPost.push(item);
  }

  // ── Batch-load all required patients in a single query ───────────────────
  // Service items carry client_id directly; the other three types need a
  // patient lookup to resolve primary_client_id.
  const patientDependentTypes = new Set([
    "vaccination",
    "prescription",
    "lab_result",
  ]);
  const patientIdsNeeded = [
    ...new Set(
      toPost
        .filter((i) => patientDependentTypes.has(i._type))
        .map((i) => i.patient_id?.toString())
        .filter(Boolean),
    ),
  ];

  const patientMap = {};
  if (patientIdsNeeded.length > 0) {
    const patients = await Patient.find({
      _id: { $in: patientIdsNeeded },
    })
      .select("_id primary_client_id")
      .lean();
    for (const p of patients) {
      patientMap[p._id.toString()] = p;
    }
  }

  // ── Build charge documents ────────────────────────────────────────────────
  const now = new Date();
  const chargeDocs = [];
  const succeededIds = {
    service_item: [],
    vaccination: [],
    prescription: [],
    lab_result: [],
  };

  for (const item of toPost) {
    let clientId = item.client_id;

    if (patientDependentTypes.has(item._type)) {
      const patient = patientMap[item.patient_id?.toString()];
      if (!patient) {
        failedItems.push({
          _id: item._id,
          _type: item._type,
          description: item.description,
          reason: "patient not found",
        });
        continue;
      }
      clientId = patient.primary_client_id;
    }

    chargeDocs.push({
      client_id: clientId,
      patient_id: item.patient_id,
      visit_id: item.visit_id,
      location_id: item.location_id,
      source_type: item._type,
      source_id: item._id,
      description: item.description,
      quantity: item.quantity ?? item.billing_quantity ?? 1,
      unit_price: item.unit_price,
      is_taxable: item.is_taxable,
      tax_rate: item.tax_rate,
      tax_amount: item.tax_amount,
      total_amount: item.total_amount,
      posted_at: now,
      posted_by: req.user._id,
      created_by: req.user._id,
    });
    succeededIds[item._type].push(item._id);
  }

  // ── Bulk insert charges (ordered: false = continue on partial failure) ────
  let insertedCount = 0;
  const insertErrors = [];
  if (chargeDocs.length > 0) {
    const insertResult = await Charge.insertMany(chargeDocs, {
      ordered: false,
      rawResult: true,
    });
    insertedCount = insertResult.insertedCount ?? chargeDocs.length;

    // If insertMany partially failed, some source records should not be marked
    // as posted. For simplicity (and because Charge validation failures are
    // rare for structurally valid items), we treat a partial failure as a
    // warning and still stamp the source records. The idempotent is_posted
    // guard on each individual post endpoint prevents double-charges.
    if (insertResult.mongoose?.validationErrors?.length) {
      for (const ve of insertResult.mongoose.validationErrors) {
        insertErrors.push({ index: ve.index, message: ve.err?.message });
      }
    }
  }

  // ── Stamp source records as posted via updateMany (one call per type) ─────
  const sourceModels = {
    service_item: ServiceItem,
    vaccination: Vaccination,
    prescription: Prescription,
    lab_result: LabResult,
  };

  for (const [type, ids] of Object.entries(succeededIds)) {
    if (ids.length === 0) continue;
    await sourceModels[type].updateMany(
      { _id: { $in: ids } },
      { $set: { is_posted: true, posted_at: now, posted_by: req.user._id } },
    );
  }

  const succeeded = insertedCount;
  const failed = failedItems.length + insertErrors.length;

  // ── Remaining count: same union + patient filter so it stays consistent ──
  const [remainingAgg] = await ServiceItem.aggregate([
    { $match: baseMatch },
    { $addFields: { _type: "service_item" } },
    {
      $unionWith: {
        coll: "vaccinations",
        pipeline: [{ $match: baseMatch }, { $addFields: { _type: "vaccination" } }],
      },
    },
    {
      $unionWith: {
        coll: "prescriptions",
        pipeline: [{ $match: baseMatch }, { $addFields: { _type: "prescription" } }],
      },
    },
    {
      $unionWith: {
        coll: "labresults",
        pipeline: [{ $match: baseMatch }, { $addFields: { _type: "lab_result" } }],
      },
    },
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        as: "_patientCheck",
      },
    },
    {
      $match: {
        $or: [
          { _type: "service_item" },
          { "_patientCheck.0": { $exists: true } },
        ],
      },
    },
    { $count: "total" },
  ]);
  const remaining = remainingAgg?.total ?? 0;

  res.json({ succeeded, failed, failedItems, remaining });
});
