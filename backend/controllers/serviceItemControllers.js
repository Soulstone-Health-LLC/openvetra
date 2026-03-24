import asyncHandler from "express-async-handler";
import ServiceItem from "../models/serviceItemModel.js";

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
  const items = await ServiceItem.find({}).sort({ createdAt: -1 });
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

  item.updated_by = req.user._id;
  item._changedBy = req.user._id;
  await item.save();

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

export {
  createServiceItem,
  getServiceItems,
  getServiceItemById,
  updateServiceItem,
  deleteServiceItem,
  getServiceItemsByClient,
  getServiceItemsByPatient,
  getServiceItemsByVisit,
};
