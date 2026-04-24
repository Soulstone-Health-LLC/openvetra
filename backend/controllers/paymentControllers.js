import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Payment from "../models/paymentModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Client from "../models/clientModel.js";

// ─── CREATE PAYMENT ───────────────────────────────────────────────────────────
// @desc    Record a new payment
// @route   POST /api/v1/payments/
// @access  Admin, Super User, Receptionist
const createPayment = asyncHandler(async (req, res) => {
  const {
    client_id,
    patient_id,
    location_id,
    amount,
    payment_method,
    payment_date,
    check_number,
    card_last_four,
    received_by,
    notes,
    status,
  } = req.body;

  const payment = new Payment({
    client_id,
    patient_id,
    location_id,
    amount,
    payment_method,
    payment_date,
    check_number,
    card_last_four,
    received_by,
    notes,
    status,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  payment._changedBy = req.user._id;
  await payment.save();

  res.status(201).json(payment);
});

// ─── LIST PAYMENTS ────────────────────────────────────────────────────────────
// @desc    Get all payments with optional filters
// @route   GET /api/v1/payments/
// @access  Admin, Super User, Receptionist
//
// Query params:
//   client_id      — filter by client
//   status         — filter by status (default: no filter)
//   payment_method — filter by payment method
const getPayments = asyncHandler(async (req, res) => {
  const { client_id, status, payment_method } = req.query;

  const filter = {};
  if (client_id) filter.client_id = client_id;
  if (status) filter.status = status;
  if (payment_method) filter.payment_method = payment_method;

  const payments = await Payment.find(filter).sort({ payment_date: -1 });
  res.json(payments);
});

// ─── GET PAYMENT BY ID ────────────────────────────────────────────────────────
// @desc    Get a single payment by ID
// @route   GET /api/v1/payments/:id
// @access  Admin, Super User, Receptionist
const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);

  if (!payment) {
    res.status(404);
    throw new Error("Payment not found");
  }

  res.json(payment);
});

// ─── UPDATE PAYMENT ───────────────────────────────────────────────────────────
// @desc    Update a payment — full edit allowed only when no allocations exist
// @route   PUT /api/v1/payments/:id
// @access  Admin, Super User
const updatePayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);

  if (!payment) {
    res.status(404);
    throw new Error("Payment not found");
  }

  if (payment.status === "voided") {
    res.status(400);
    throw new Error("Cannot update a voided payment");
  }

  const allocationCount = await PaymentAllocation.countDocuments({
    payment_id: payment._id,
  });
  if (allocationCount > 0) {
    res.status(400);
    throw new Error(
      "Cannot edit a payment that already has allocations. Remove all allocations first.",
    );
  }

  const {
    location_id,
    amount,
    payment_method,
    payment_date,
    check_number,
    card_last_four,
    received_by,
    notes,
  } = req.body;

  if (location_id !== undefined) payment.location_id = location_id;
  if (amount !== undefined) payment.amount = amount;
  if (payment_method !== undefined) payment.payment_method = payment_method;
  if (payment_date !== undefined) payment.payment_date = payment_date;
  if (check_number !== undefined)
    payment.check_number = check_number ?? undefined;
  if (card_last_four !== undefined)
    payment.card_last_four = card_last_four ?? undefined;
  if (received_by !== undefined) payment.received_by = received_by ?? undefined;
  if (notes !== undefined) payment.notes = notes;

  payment.updated_by = req.user._id;
  payment._changedBy = req.user._id;
  await payment.save();

  res.json(payment);
});

// ─── DELETE PAYMENT ───────────────────────────────────────────────────────────
// @desc    Delete a payment — only allowed when no allocations exist
// @route   DELETE /api/v1/payments/:id
// @access  Admin, Super User
const deletePayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);

  if (!payment) {
    res.status(404);
    throw new Error("Payment not found");
  }

  const allocationCount = await PaymentAllocation.countDocuments({
    payment_id: payment._id,
  });
  if (allocationCount > 0) {
    res.status(400);
    throw new Error(
      "Cannot delete a payment that has allocations. Remove all allocations first.",
    );
  }

  payment._changedBy = req.user._id;
  await payment.deleteOne();

  res.json({ message: "Payment deleted" });
});

// ─── VOID PAYMENT ─────────────────────────────────────────────────────────────
// @desc    Void a payment — excludes it from all balance computations
// @route   PUT /api/v1/payments/:id/void
// @access  Admin, Super User
const voidPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);

  if (!payment) {
    res.status(404);
    throw new Error("Payment not found");
  }

  if (payment.status === "voided") {
    res.status(400);
    throw new Error("Payment is already voided");
  }

  payment.status = "voided";
  payment.updated_by = req.user._id;
  payment._changedBy = req.user._id;
  await payment.save();

  res.json(payment);
});

// ─── LIST PAYMENTS BY CLIENT ─────────────────────────────────────────────────
// @desc    Get all payments for a specific client
// @route   GET /api/v1/payments/client/:clientId
// @access  Admin, Super User, Receptionist
const getPaymentsByClient = asyncHandler(async (req, res) => {
  const { status, payment_method } = req.query;

  const filter = { client_id: req.params.clientId };
  if (status) filter.status = status;
  if (payment_method) filter.payment_method = payment_method;

  const payments = await Payment.find(filter).sort({ payment_date: -1 });
  res.json(payments);
});

// ─── PAYMENTS WITH ALLOCATION STATUS ────────────────────────────────────────
// @desc    Paginated list of all recorded payments annotated with allocated and
//          remaining amounts. Supports ?filter=unallocated or
//          ?hide_fully_allocated=true to restrict to payments that still have
//          funds available to apply.
// @route   GET /api/v1/payments/unallocated
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const getUnallocatedPayments = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const filterUnallocated =
    req.query.filter === "unallocated" ||
    req.query.hide_fully_allocated === "true";

  const initialMatch = { status: "recorded" };
  if (req.query.client_id)
    initialMatch.client_id = new mongoose.Types.ObjectId(req.query.client_id);
  if (req.query.client_name) {
    const matchedClients = await Client.find({
      $or: [
        { first_name: { $regex: req.query.client_name, $options: "i" } },
        { last_name: { $regex: req.query.client_name, $options: "i" } },
      ],
    })
      .select("_id")
      .lean();
    initialMatch.client_id = { $in: matchedClients.map((c) => c._id) };
  }
  if (req.query.date_from || req.query.date_to) {
    initialMatch.payment_date = {};
    if (req.query.date_from)
      initialMatch.payment_date.$gte = new Date(req.query.date_from);
    if (req.query.date_to)
      initialMatch.payment_date.$lte = new Date(
        req.query.date_to + "T23:59:59",
      );
  }

  const basePipeline = [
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
        allocated: { $sum: "$allocations.amount" },
      },
    },
    {
      $addFields: {
        remaining: { $subtract: ["$amount", "$allocated"] },
      },
    },
    ...(filterUnallocated ? [{ $match: { remaining: { $gt: 0 } } }] : []),
    { $sort: { payment_date: -1 } },
  ];

  const [countResult, payments] = await Promise.all([
    Payment.aggregate([...basePipeline, { $count: "total" }]),
    Payment.aggregate([...basePipeline, { $skip: skip }, { $limit: limit }]),
  ]);

  const total = countResult[0]?.total ?? 0;

  const clientIds = [
    ...new Set(payments.map((p) => p.client_id?.toString()).filter(Boolean)),
  ];
  const clients = await Client.find({ _id: { $in: clientIds } })
    .select("first_name last_name")
    .lean();
  const clientMap = Object.fromEntries(
    clients.map((c) => [c._id.toString(), c]),
  );

  const data = payments.map((p) => ({
    ...p,
    allocations: undefined,
    client: clientMap[p.client_id?.toString()] ?? null,
  }));

  res.json({ data, total, page, pages: Math.ceil(total / limit) });
});

export {
  createPayment,
  getPayments,
  getPaymentById,
  updatePayment,
  deletePayment,
  voidPayment,
  getPaymentsByClient,
  getUnallocatedPayments,
};
