import asyncHandler from "express-async-handler";
import Payment from "../models/paymentModel.js";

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
// @desc    Update a payment (notes only)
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

  const { notes } = req.body;
  if (notes !== undefined) payment.notes = notes;

  payment.updated_by = req.user._id;
  payment._changedBy = req.user._id;
  await payment.save();

  res.json(payment);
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

export {
  createPayment,
  getPayments,
  getPaymentById,
  updatePayment,
  voidPayment,
  getPaymentsByClient,
};
