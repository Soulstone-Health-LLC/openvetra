import asyncHandler from "express-async-handler";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Payment from "../models/paymentModel.js";
import ServiceItem from "../models/serviceItemModel.js";

// ─── CREATE ALLOCATION ────────────────────────────────────────────────────────
// @desc    Link a payment to a service item charge
// @route   POST /api/v1/allocations/
// @access  Admin, Super User, Receptionist
//
// Business rule: payment.client_id must equal service_item.client_id
const createAllocation = asyncHandler(async (req, res) => {
  const { payment_id, service_item_id, amount, notes } = req.body;

  // Validate required fields before any DB lookup
  if (
    !payment_id ||
    !service_item_id ||
    amount === undefined ||
    amount === null
  ) {
    res.status(400);
    throw new Error("payment_id, service_item_id, and amount are required");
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

  // Validate service item exists
  const serviceItem = await ServiceItem.findById(service_item_id);
  if (!serviceItem) {
    res.status(404);
    throw new Error("Service item not found");
  }

  // Cross-client guard
  if (payment.client_id.toString() !== serviceItem.client_id.toString()) {
    res.status(400);
    throw new Error(
      "Allocation cannot cross clients — payment and service item must belong to the same client",
    );
  }

  const allocation = new PaymentAllocation({
    payment_id,
    service_item_id,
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

// ─── LIST ALLOCATIONS BY SERVICE ITEM ────────────────────────────────────────
// @desc    Get all allocations against a charge (service item)
// @route   GET /api/v1/allocations/service-item/:serviceItemId
// @access  Admin, Super User, Receptionist
const getAllocationsByServiceItem = asyncHandler(async (req, res) => {
  const allocations = await PaymentAllocation.find({
    service_item_id: req.params.serviceItemId,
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
  getAllocationsByServiceItem,
  getAllocationsByClient,
  getAllocationById,
  deleteAllocation,
};
