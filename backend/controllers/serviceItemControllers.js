import asyncHandler from "express-async-handler";
import ServiceItem from "../models/serviceItemModel.js";
import Charge from "../models/chargeModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";

// ─── CREATE SERVICE ITEM ──────────────────────────────────────────────────────
// @desc    Record a new service item (charge)
// @route   POST /api/v1/services/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createServiceItem = asyncHandler(async (req, res) => {
  const {
    client_id,
    patient_id,
    visit_id,
    location_id,
    service_name,
    quantity,
    unit_price,
    is_taxable,
    tax_rate,
    status,
    notes,
  } = req.body;

  const item = new ServiceItem({
    client_id,
    patient_id,
    visit_id,
    location_id,
    service_name,
    quantity,
    unit_price,
    is_taxable,
    tax_rate,
    status,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  item._changedBy = req.user._id;
  await item.save();

  res.status(201).json(item);
});

// ─── LIST ALL SERVICE ITEMS ───────────────────────────────────────────────────
// @desc    Get all service items
// @route   GET /api/v1/services/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getServiceItems = asyncHandler(async (req, res) => {
  const items = await ServiceItem.find({})
    .populate("patient_id", "name")
    .sort({ createdAt: -1 });
  res.json(items);
});

// ─── GET SERVICE ITEM BY ID ───────────────────────────────────────────────────
// @desc    Get a single service item by ID
// @route   GET /api/v1/services/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getServiceItemById = asyncHandler(async (req, res) => {
  const item = await ServiceItem.findById(req.params.id);

  if (!item) {
    res.status(404);
    throw new Error("Service item not found");
  }

  res.json(item);
});

// ─── UPDATE SERVICE ITEM ──────────────────────────────────────────────────────
// @desc    Update a service item
// @route   PUT /api/v1/services/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateServiceItem = asyncHandler(async (req, res) => {
  const item = await ServiceItem.findById(req.params.id);

  if (!item) {
    res.status(404);
    throw new Error("Service item not found");
  }

  const {
    visit_id,
    location_id,
    service_name,
    quantity,
    unit_price,
    is_taxable,
    tax_rate,
    status,
    notes,
  } = req.body;

  // client_id and patient_id are not updatable — billing party and patient are fixed
  if (visit_id !== undefined) item.visit_id = visit_id || undefined;
  if (location_id !== undefined) item.location_id = location_id;
  if (service_name !== undefined) item.service_name = service_name;
  if (quantity !== undefined) item.quantity = quantity;
  if (unit_price !== undefined) item.unit_price = unit_price;
  if (is_taxable !== undefined) item.is_taxable = is_taxable;
  if (tax_rate !== undefined) item.tax_rate = tax_rate;
  if (status !== undefined) item.status = status;
  if (notes !== undefined) item.notes = notes || undefined;

  const previouslyPosted = item.is_posted;
  item.updated_by = req.user._id;
  item._changedBy = req.user._id;
  await item.save();

  // Auto-void the Charge when the item is marked in error
  if (previouslyPosted && item.status === "in error") {
    const now = new Date();
    await Charge.findOneAndUpdate(
      { source_type: "service_item", source_id: item._id, status: "posted" },
      { status: "voided", voided_at: now, voided_by: req.user._id },
    );
  }

  res.json(item);
});

// ─── DELETE SERVICE ITEM ──────────────────────────────────────────────────────
// @desc    Delete a service item
// @route   DELETE /api/v1/services/:id
// @access  Admin, Super User
const deleteServiceItem = asyncHandler(async (req, res) => {
  const item = await ServiceItem.findById(req.params.id);

  if (!item) {
    res.status(404);
    throw new Error("Service item not found");
  }

  if (item.is_posted) {
    const charge = await Charge.findOne({
      source_type: "service_item",
      source_id: item._id,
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

  item._changedBy = req.user._id;
  await item.deleteOne();

  res.json({ message: "Service item deleted" });
});

// ─── GET SERVICE ITEMS BY CLIENT ──────────────────────────────────────────────
// @desc    Get all service items for a client
// @route   GET /api/v1/services/client/:clientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getServiceItemsByClient = asyncHandler(async (req, res) => {
  const items = await ServiceItem.find({
    client_id: req.params.clientId,
  }).sort({ createdAt: -1 });
  res.json(items);
});

// ─── GET SERVICE ITEMS BY PATIENT ─────────────────────────────────────────────
// @desc    Get all service items for a patient
// @route   GET /api/v1/services/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getServiceItemsByPatient = asyncHandler(async (req, res) => {
  const items = await ServiceItem.find({
    patient_id: req.params.patientId,
  }).sort({ createdAt: -1 });
  res.json(items);
});

// ─── GET SERVICE ITEMS BY VISIT ───────────────────────────────────────────────
// @desc    Get all service items for a visit
// @route   GET /api/v1/services/visit/:visitId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getServiceItemsByVisit = asyncHandler(async (req, res) => {
  const items = await ServiceItem.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(items);
});

// ─── POST SERVICE ITEM ───────────────────────────────────────────────────────────
// @desc    Post a service item to the billing ledger (creates a Charge)
// @route   PUT /api/v1/services/:id/post
// @access  Admin, Veterinarian, Vet Tech
const postServiceItem = asyncHandler(async (req, res) => {
  const serviceItem = await ServiceItem.findById(req.params.id);
  if (!serviceItem) {
    res.status(404);
    throw new Error("Service item not found");
  }
  if (serviceItem.is_posted) {
    res.status(409);
    throw new Error("Service item is already posted");
  }
  if (serviceItem.status === "in error") {
    res.status(400);
    throw new Error("Cannot post a service item marked as in error");
  }
  if (serviceItem.unit_price == null) {
    res.status(400);
    throw new Error("unit_price is required to post a service item");
  }

  const now = new Date();
  const charge = await Charge.create({
    client_id: serviceItem.client_id,
    patient_id: serviceItem.patient_id,
    visit_id: serviceItem.visit_id,
    location_id: serviceItem.location_id,
    source_type: "service_item",
    source_id: serviceItem._id,
    description: serviceItem.service_name,
    quantity: serviceItem.quantity ?? 1,
    unit_price: serviceItem.unit_price,
    is_taxable: serviceItem.is_taxable,
    tax_rate: serviceItem.tax_rate,
    tax_amount: serviceItem.tax_amount,
    total_amount: serviceItem.total_amount,
    posted_at: now,
    posted_by: req.user._id,
    created_by: req.user._id,
  });

  serviceItem.is_posted = true;
  serviceItem.posted_at = now;
  serviceItem.posted_by = req.user._id;
  serviceItem._changedBy = req.user._id;
  await serviceItem.save();

  res.status(201).json({ serviceItem, charge });
});

// ─── UNPOST SERVICE ITEM ──────────────────────────────────────────────────────────
// @desc    Unpost a service item — voids the Charge
// @route   PUT /api/v1/services/:id/unpost
// @access  Admin
const unpostServiceItem = asyncHandler(async (req, res) => {
  const serviceItem = await ServiceItem.findById(req.params.id);
  if (!serviceItem) {
    res.status(404);
    throw new Error("Service item not found");
  }
  if (!serviceItem.is_posted) {
    res.status(409);
    throw new Error("Service item is not posted");
  }

  const charge = await Charge.findOne({
    source_type: "service_item",
    source_id: serviceItem._id,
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
      source_type: "service_item",
      source_id: serviceItem._id,
      status: "posted",
    },
    { status: "voided", voided_at: now, voided_by: req.user._id },
  );

  serviceItem.is_posted = false;
  serviceItem._changedBy = req.user._id;
  await serviceItem.save();

  res.json(serviceItem);
});

export {
  createServiceItem,
  getServiceItems,
  getServiceItemById,
  updateServiceItem,
  deleteServiceItem,
  getServiceItemsByClient,
  getServiceItemsByPatient,
  getServiceItemsByVisit,
  postServiceItem,
  unpostServiceItem,
};
