import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import passport from "passport";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import configurePassport from "./middleware/passportConfig.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";
import logger from "./utils/logger.js";
import userRoutes from "./routes/userRoutes.js";
import personRoutes from "./routes/personRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import clientRoutes from "./routes/clientRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import visitRoutes from "./routes/visitRoutes.js";
import vaccinationRoutes from "./routes/vaccinationRoutes.js";
import prescriptionRoutes from "./routes/prescriptionRoutes.js";
import diagnosisRoutes from "./routes/diagnosisRoutes.js";
import labResultRoutes from "./routes/labResultRoutes.js";
import serviceItemRoutes from "./routes/serviceItemRoutes.js";
import codeCatalogRoutes from "./routes/codeCatalogRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import paymentAllocationRoutes from "./routes/paymentAllocationRoutes.js";
import chargeRoutes from "./routes/chargeRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import portalRoutes from "./routes/portalRoutes.js";
import practiceSettingsRoutes from "./routes/practiceSettingsRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";

const app = express();

configurePassport(passport);

// Middleware
const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:3000",
].filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

// HTTP request logging
app.use((req, _res, next) => {
  logger.info({
    message: "incoming request",
    method: req.method,
    url: req.originalUrl,
  });
  next();
});

// Health check (unauthenticated, used by Docker and monitoring)
app.get("/health", (_req, res) => {
  const dbState = mongoose.connection.readyState;
  // 1 = connected; anything else is not fully ready
  const dbOk = dbState === 1;

  const checks = {
    db: dbOk ? "ok" : "error",
  };

  const allOk = Object.values(checks).every((v) => v === "ok");
  const status = allOk ? "ok" : "error";
  const httpStatus = allOk ? 200 : 503;

  res.status(httpStatus).json({
    status,
    uptime: Math.floor(process.uptime()),
    checks,
  });
});

// Routes - Users
app.use("/api/v1/users", userRoutes);

// Routes - Persons
app.use("/api/v1/persons", personRoutes);

// Routes - Locations
app.use("/api/v1/locations", locationRoutes);

// Routes - Clients
app.use("/api/v1/clients", clientRoutes);

// Routes - Patients
app.use("/api/v1/patients", patientRoutes);

// Routes - Appointments
app.use("/api/v1/appointments", appointmentRoutes);

// Routes - Visits
app.use("/api/v1/visits", visitRoutes);

// Routes - Vaccinations
app.use("/api/v1/vaccinations", vaccinationRoutes);

// Routes - Prescriptions
app.use("/api/v1/prescriptions", prescriptionRoutes);

// Routes - Diagnoses
app.use("/api/v1/diagnoses", diagnosisRoutes);

// Routes - Lab Results
app.use("/api/v1/lab-results", labResultRoutes);

// Routes - Service Items
app.use("/api/v1/services", serviceItemRoutes);

// Routes - Code Catalog
app.use("/api/v1/codes", codeCatalogRoutes);

// Routes - Payments
app.use("/api/v1/payments", paymentRoutes);

// Routes - Payment Allocations
app.use("/api/v1/allocations", paymentAllocationRoutes);

// Routes - Charges
app.use("/api/v1/charges", chargeRoutes);

// Routes - Documents
app.use("/api/v1/documents", documentRoutes);

// Routes - Invoices
app.use("/api/v1/invoices", invoiceRoutes);

// Uploaded files — served statically at /uploads/*
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes - Dashboard
app.use("/api/v1/dashboard", dashboardRoutes);

// Routes - Reports
app.use("/api/v1/reports", reportRoutes);

// Routes - Pet Owner Portal
app.use("/api/v1/portal", portalRoutes);

// Routes - Practice Settings
app.use("/api/v1/practice-settings", practiceSettingsRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

export default app;
