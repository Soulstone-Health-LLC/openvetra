import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  getCharges,
  getChargeById,
  getChargesByClient,
  getChargesByPatient,
  getChargesByVisit,
  getUnpostedItems,
  correctCharge,
  postAllItems,
} from "../controllers/chargeControllers.js";

const router = express.Router();

const billingStaff = requireRole(
  "admin",
  "veterinarian",
  "vet tech",
  "office staff",
);

router.use(protect);

router.get("/", billingStaff, getCharges);
// Named routes before /:id to avoid param capture
router.get("/client/:clientId", billingStaff, getChargesByClient);
router.get("/patient/:patientId", billingStaff, getChargesByPatient);
router.get("/visit/:visitId", billingStaff, getChargesByVisit);
router.get("/unposted", billingStaff, getUnpostedItems);
router.post("/post-all", requireRole("admin"), postAllItems);
router.get("/:id", billingStaff, getChargeById);
router.patch("/:id/correct", requireRole("admin"), correctCharge);

export default router;
