import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Payment from "../models/paymentModel.js";
import Charge from "../models/chargeModel.js";
import Patient from "../models/patientModel.js";
import Client from "../models/clientModel.js";

// ─── CREATE ALLOCATION ────────────────────────────────────────────────────────
// @desc    Link a payment to a posted charge
// @route   POST /api/v1/allocations/
// @access  Admin, Veterinarian, Vet Tech, Office Staff
//
// Business rule: payment.client_id must equal charge.client_id
const createAllocation = asyncHandler(async (req, res) => {
  const { payment_id, charge_id, amount, notes } = req.body;

  // Validate required fields before any DB lookup
  if (!payment_id || !charge_id || amount === undefined || amount === null) {
    res.status(400);
    throw new Error("payment_id, charge_id, and amount are required");
  }

  // Validate payment exists and is not voided
  const payment = await Payment.findById(payment_id);
  if (!payment) {
    res.status(404);
    throw new Error("Payment not found");
  }
  if (payment.status === "voided") {
    res.status(400);
    throw new Error("Cannot allocate against a voided payment");
  }

  // Validate charge exists and is posted
  const charge = await Charge.findById(charge_id);
  if (!charge) {
    res.status(404);
    throw new Error("Charge not found");
  }
  if (charge.status !== "posted") {
    res.status(400);
    throw new Error("Cannot allocate against a voided charge");
  }

  // Cross-client guard
  if (payment.client_id.toString() !== charge.client_id.toString()) {
    res.status(400);
    throw new Error(
      "Allocation cannot cross clients — payment and charge must belong to the same client",
    );
  }

  // Guard: amount must not exceed the payment's remaining balance
  const existingForPayment = await PaymentAllocation.aggregate([
    { $match: { payment_id: payment._id } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const alreadyAllocated = existingForPayment[0]?.total ?? 0;
  const paymentRemaining =
    Math.round((payment.amount - alreadyAllocated) * 100) / 100;
  if (amount > paymentRemaining + 0.001) {
    res.status(400);
    throw new Error(
      `Amount exceeds the available balance for this payment. Available: $${paymentRemaining.toFixed(2)}`,
    );
  }

  const allocation = new PaymentAllocation({
    payment_id,
    charge_id,
    client_id: payment.client_id,
    amount,
    notes,
    allocated_by: req.user._id,
    allocated_at: new Date(),
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  allocation._changedBy = req.user._id;
  await allocation.save();

  res.status(201).json(allocation);
});

// ─── LIST ALLOCATIONS BY PAYMENT ─────────────────────────────────────────────
// @desc    Get all allocations for a specific payment
// @route   GET /api/v1/allocations/payment/:paymentId
// @access  Admin, Super User, Receptionist
const getAllocationsByPayment = asyncHandler(async (req, res) => {
  const allocations = await PaymentAllocation.find({
    payment_id: req.params.paymentId,
  })
    .populate({
      path: "charge_id",
      select: "description total_amount source_type patient_id posted_at",
      populate: { path: "patient_id", select: "name" },
    })
    .sort({ allocated_at: -1 });

  res.json(allocations);
});

// ─── LIST ALLOCATIONS BY CHARGE ───────────────────────────────────────────────
// @desc    Get all allocations against a posted charge
// @route   GET /api/v1/allocations/charge/:chargeId
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const getAllocationsByCharge = asyncHandler(async (req, res) => {
  const allocations = await PaymentAllocation.find({
    charge_id: req.params.chargeId,
  }).sort({ allocated_at: -1 });

  res.json(allocations);
});

// ─── LIST ALLOCATIONS BY CLIENT ──────────────────────────────────────────────
// @desc    Get all allocations for a client
// @route   GET /api/v1/allocations/client/:clientId
// @access  Admin, Super User, Receptionist
const getAllocationsByClient = asyncHandler(async (req, res) => {
  const allocations = await PaymentAllocation.find({
    client_id: req.params.clientId,
  }).sort({ allocated_at: -1 });

  res.json(allocations);
});

// ─── GET ALLOCATION BY ID ─────────────────────────────────────────────────────
// @desc    Get a single allocation by ID
// @route   GET /api/v1/allocations/:id
// @access  Admin, Super User, Receptionist
const getAllocationById = asyncHandler(async (req, res) => {
  const allocation = await PaymentAllocation.findById(req.params.id);

  if (!allocation) {
    res.status(404);
    throw new Error("Allocation not found");
  }

  res.json(allocation);
});

// ─── DELETE ALLOCATION ────────────────────────────────────────────────────────
// @desc    Delete an allocation (data-correction only)
// @route   DELETE /api/v1/allocations/:id
// @access  Admin, Super User
const deleteAllocation = asyncHandler(async (req, res) => {
  const allocation = await PaymentAllocation.findById(req.params.id);

  if (!allocation) {
    res.status(404);
    throw new Error("Allocation not found");
  }

  allocation._changedBy = req.user._id;
  await allocation.deleteOne();

  res.json({ message: "Allocation deleted" });
});

// ─── AUTO-ALLOCATE (FIFO) ─────────────────────────────────────────────────────
// @desc    Apply oldest available payments to oldest posted charges (FIFO).
//          Accepts the same filter params as the Posted Charges table so the
//          operation is scoped to exactly what the user currently sees.
// @route   POST /api/v1/allocations/auto
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const autoAllocate = asyncHandler(async (req, res) => {
  const {
    patient_name,
    date_from,
    date_to,
    patient_id,
    batch_skip = 0,
    batch_size = 100,
  } = req.body;

  // Build charge filter matching the same logic as chargeControllers.getCharges
  const chargeFilter = { status: "posted" };
  if (date_from || date_to) {
    chargeFilter.posted_at = {};
    if (date_from) chargeFilter.posted_at.$gte = new Date(date_from);
    if (date_to) chargeFilter.posted_at.$lte = new Date(date_to + "T23:59:59");
  }
  if (patient_id) {
    chargeFilter.patient_id = patient_id;
  } else if (patient_name) {
    const patients = await Patient.find({
      name: { $regex: patient_name, $options: "i" },
    })
      .select("_id")
      .lean();
    chargeFilter.patient_id = { $in: patients.map((p) => p._id) };
  }

  // Load ALL matching charges oldest-first (across all pages)
  const charges = await Charge.find(chargeFilter).sort({ posted_at: 1 }).lean();
  if (charges.length === 0) {
    return res.json({
      allocations_created: 0,
      amount_applied: 0,
      clients_total: 0,
      clients_processed: 0,
      clients_remaining: 0,
    });
  }

  // Compute each charge's current remaining balance
  const chargeIds = charges.map((c) => c._id);
  const existingAllocs = await PaymentAllocation.aggregate([
    { $match: { charge_id: { $in: chargeIds } } },
    { $group: { _id: "$charge_id", allocated: { $sum: "$amount" } } },
  ]);
  const chargeAllocMap = Object.fromEntries(
    existingAllocs.map((a) => [a._id.toString(), a.allocated]),
  );
  const chargesNeedingFunds = charges
    .map((c) => ({
      ...c,
      remaining_balance:
        (c.total_amount ?? 0) - (chargeAllocMap[c._id.toString()] ?? 0),
    }))
    .filter((c) => c.remaining_balance > 0.005);

  if (chargesNeedingFunds.length === 0) {
    return res.json({
      allocations_created: 0,
      amount_applied: 0,
      clients_total: 0,
      clients_processed: 0,
      clients_remaining: 0,
    });
  }

  // Ordered, deduplicated list of clients that have outstanding charges.
  // The ordering is stable (derived from posted_at ASC sort) so batch_skip
  // advances correctly across calls.
  const allClientIds = [
    ...new Set(chargesNeedingFunds.map((c) => c.client_id.toString())),
  ];
  const clients_total = allClientIds.length;

  // This batch's slice of clients
  const batchClientIds = allClientIds.slice(
    batch_skip,
    batch_skip + batch_size,
  );
  const clients_processed = batchClientIds.length;
  const clients_remaining = Math.max(
    0,
    clients_total - batch_skip - clients_processed,
  );

  if (clients_processed === 0) {
    return res.json({
      allocations_created: 0,
      amount_applied: 0,
      clients_total,
      clients_processed: 0,
      clients_remaining,
    });
  }

  // Only process charges belonging to this batch's clients
  const batchClientSet = new Set(batchClientIds);
  const batchCharges = chargesNeedingFunds.filter((c) =>
    batchClientSet.has(c.client_id.toString()),
  );

  // Per-client: load payments with remaining balance, oldest first
  const clientPaymentMap = {};
  await Promise.all(
    batchClientIds.map(async (clientId) => {
      const payments = await Payment.aggregate([
        {
          $match: {
            client_id: new mongoose.Types.ObjectId(clientId),
            status: "recorded",
          },
        },
        {
          $lookup: {
            from: "paymentallocations",
            localField: "_id",
            foreignField: "payment_id",
            as: "allocations",
          },
        },
        {
          $addFields: {
            remaining: {
              $subtract: ["$amount", { $sum: "$allocations.amount" }],
            },
          },
        },
        { $match: { remaining: { $gt: 0 } } },
        { $sort: { payment_date: 1 } },
        { $project: { _id: 1, client_id: 1, remaining: 1 } },
      ]);
      // Spread into plain objects so we can mutate `remaining` in the loop
      clientPaymentMap[clientId] = payments.map((p) => ({ ...p }));
    }),
  );

  // FIFO allocation loop
  let allocations_created = 0;
  let amount_applied = 0;

  for (const charge of batchCharges) {
    const clientId = charge.client_id.toString();
    const payments = clientPaymentMap[clientId] ?? [];
    let need = charge.remaining_balance;

    for (const payment of payments) {
      if (need <= 0.005) break;
      if (payment.remaining <= 0.005) continue;

      const apply = Math.round(Math.min(need, payment.remaining) * 100) / 100;
      if (apply <= 0) continue;

      const allocation = new PaymentAllocation({
        payment_id: payment._id,
        charge_id: charge._id,
        client_id: charge.client_id,
        amount: apply,
        allocated_by: req.user._id,
        allocated_at: new Date(),
        created_by: req.user._id,
        updated_by: req.user._id,
      });
      allocation._changedBy = req.user._id;
      await allocation.save();

      payment.remaining -= apply;
      need -= apply;
      allocations_created++;
      amount_applied += apply;
    }
  }

  res.json({
    allocations_created,
    amount_applied: Math.round(amount_applied * 100) / 100,
    clients_total,
    clients_processed,
    clients_remaining,
  });
});

// ─── AUTO-ALLOCATE BY PAYMENT (FIFO) ───────────────────────────────────────────
// @desc    Apply unallocated payment funds to oldest outstanding charges (FIFO).
//          When payment_id is supplied, only processes that single payment.
//          Otherwise filters payments by client_name / date_from / date_to.
// @route   POST /api/v1/allocations/auto-by-payment
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const autoAllocateByPayment = asyncHandler(async (req, res) => {
  const { payment_id, client_name, date_from, date_to } = req.body;

  // Build initial match for payments
  const initialMatch = { status: "recorded" };
  if (payment_id) {
    initialMatch._id = new mongoose.Types.ObjectId(payment_id);
  } else {
    if (client_name) {
      const matchedClients = await Client.find({
        $or: [
          { first_name: { $regex: client_name, $options: "i" } },
          { last_name: { $regex: client_name, $options: "i" } },
        ],
      })
        .select("_id")
        .lean();
      initialMatch.client_id = { $in: matchedClients.map((c) => c._id) };
    }
    if (date_from || date_to) {
      initialMatch.payment_date = {};
      if (date_from) initialMatch.payment_date.$gte = new Date(date_from);
      if (date_to)
        initialMatch.payment_date.$lte = new Date(date_to + "T23:59:59");
    }
  }

  // Load payments with remaining balance, oldest first
  const payments = await Payment.aggregate([
    { $match: initialMatch },
    {
      $lookup: {
        from: "paymentallocations",
        localField: "_id",
        foreignField: "payment_id",
        as: "allocations",
      },
    },
    {
      $addFields: {
        remaining: {
          $subtract: ["$amount", { $sum: "$allocations.amount" }],
        },
      },
    },
    { $match: { remaining: { $gt: 0 } } },
    { $sort: { payment_date: 1 } },
    { $project: { _id: 1, client_id: 1, remaining: 1 } },
  ]);

  if (payments.length === 0) {
    return res.json({ allocations_created: 0, amount_applied: 0 });
  }

  // Per-client: load oldest outstanding charges with remaining balance
  const clientIds = [...new Set(payments.map((p) => p.client_id.toString()))];
  const clientChargeMap = {};
  await Promise.all(
    clientIds.map(async (clientId) => {
      const charges = await Charge.aggregate([
        {
          $match: {
            client_id: new mongoose.Types.ObjectId(clientId),
            status: "posted",
          },
        },
        {
          $lookup: {
            from: "paymentallocations",
            localField: "_id",
            foreignField: "charge_id",
            as: "allocations",
          },
        },
        {
          $addFields: {
            remaining_balance: {
              $subtract: ["$total_amount", { $sum: "$allocations.amount" }],
            },
          },
        },
        { $match: { remaining_balance: { $gt: 0 } } },
        { $sort: { posted_at: 1 } },
        { $project: { _id: 1, client_id: 1, remaining_balance: 1 } },
      ]);
      clientChargeMap[clientId] = charges.map((c) => ({ ...c }));
    }),
  );

  // FIFO: for each payment (oldest first), apply to oldest outstanding charges
  const paymentsMutable = payments.map((p) => ({ ...p }));
  let allocations_created = 0;
  let amount_applied = 0;

  for (const payment of paymentsMutable) {
    const clientId = payment.client_id.toString();
    const charges = clientChargeMap[clientId] ?? [];

    for (const charge of charges) {
      if (payment.remaining <= 0.005) break;
      if (charge.remaining_balance <= 0.005) continue;

      const apply =
        Math.round(
          Math.min(payment.remaining, charge.remaining_balance) * 100,
        ) / 100;
      if (apply <= 0) continue;

      const allocation = new PaymentAllocation({
        payment_id: payment._id,
        charge_id: charge._id,
        client_id: payment.client_id,
        amount: apply,
        allocated_by: req.user._id,
        allocated_at: new Date(),
        created_by: req.user._id,
        updated_by: req.user._id,
      });
      allocation._changedBy = req.user._id;
      await allocation.save();

      payment.remaining -= apply;
      charge.remaining_balance -= apply;
      allocations_created++;
      amount_applied += apply;
    }
  }

  res.json({
    allocations_created,
    amount_applied: Math.round(amount_applied * 100) / 100,
  });
});

export {
  createAllocation,
  getAllocationsByPayment,
  getAllocationsByCharge,
  getAllocationsByClient,
  getAllocationById,
  deleteAllocation,
  autoAllocate,
  autoAllocateByPayment,
};
