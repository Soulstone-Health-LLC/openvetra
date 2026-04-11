import asyncHandler from "express-async-handler";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Payment from "../models/paymentModel.js";
import Charge from "../models/chargeModel.js";

// ─── CREATE ALLOCATION ────────────────────────────────────────────────────────
// @desc    Link a payment to a posted charge
// @route   POST /api/v1/allocations/
// @access  Admin, Veterinarian, Vet Tech, Office Staff
//
// Business rule: payment.client_id must equal charge.client_id
const createAllocation = asyncHandler(async (req, res) => {
  const { payment_id, charge_id, amount, notes } = req.body;

  // Validate required fields before any DB lookup
  if (
    !payment_id ||
    !charge_id ||
    amount === undefined ||
    amount === null
  ) {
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
  }).sort({ allocated_at: -1 });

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

export {
  createAllocation,
  getAllocationsByPayment,
  getAllocationsByCharge,
  getAllocationsByClient,
  getAllocationById,
  deleteAllocation,
};
