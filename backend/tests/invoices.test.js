import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/invoices";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const SERVICES = "/api/v1/services";
const PAYMENTS = "/api/v1/payments";
const LOCATIONS = "/api/v1/locations";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

// ─── INVOICES ─────────────────────────────────────────────────────────────────

describe("GET /api/v1/invoices", () => {
  let adminToken, vetToken, receptionistToken, superUserToken, vetTechToken;
  let clientId, patientId, locationId;

  beforeEach(async () => {
    [adminToken, vetToken, receptionistToken, superUserToken, vetTechToken] =
      await Promise.all([
        seedAndAuth("inv.admin@test.com", "admin"),
        seedAndAuth("inv.vet@test.com", "veterinarian"),
        seedAndAuth("inv.recep@test.com", "receptionist"),
        seedAndAuth("inv.super@test.com", "super user"),
        seedAndAuth("inv.tech@test.com", "vet tech"),
      ]);

    // Create location
    const locRes = await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Invoice Clinic",
        address_line1: "1 Bill St",
        city: "Finance",
        state: "TX",
        zip_code: "75001",
      });
    locationId = locRes.body._id;

    // Create client
    const clientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ first_name: "Invoice", last_name: "Client" });
    clientId = clientRes.body._id;

    // Create patient
    const patientRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "InvPet", species: "canine", primary_client_id: clientId });
    patientId = patientRes.body._id;

    // Create service items:
    //   Exam:  qty 1, unit $75, no tax  => total $75
    //   Vax:   qty 2, unit $25, tax 8%  => tax $4, total $54
    await Promise.all([
      request(app)
        .post(SERVICES)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          client_id: clientId,
          patient_id: patientId,
          location_id: locationId,
          service_name: "Exam",
          quantity: 1,
          unit_price: 75,
          is_taxable: false,
        }),
      request(app)
        .post(SERVICES)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          client_id: clientId,
          patient_id: patientId,
          location_id: locationId,
          service_name: "Vaccination",
          quantity: 2,
          unit_price: 25,
          is_taxable: true,
          tax_rate: 8,
        }),
    ]);

    // Create a payment: $50 cash
    await request(app)
      .post(PAYMENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        client_id: clientId,
        patient_id: patientId,
        location_id: locationId,
        amount: 50,
        payment_method: "cash",
        payment_date: new Date().toISOString(),
      });
  });

  // ─── CLIENT STATEMENT — JSON ──────────────────────────────────────────────

  describe("GET /client/:clientId", () => {
    test("admin can retrieve a client statement", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("client");
      expect(res.body).toHaveProperty("charges");
      expect(res.body).toHaveProperty("payments");
      expect(res.body).toHaveProperty("summary");
      expect(Array.isArray(res.body.charges)).toBe(true);
      expect(Array.isArray(res.body.payments)).toBe(true);
    });

    test("super user can retrieve a client statement", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${superUserToken}`);
      expect(res.status).toBe(200);
    });

    test("veterinarian can retrieve a client statement", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${vetToken}`);
      expect(res.status).toBe(200);
    });

    test("receptionist can retrieve a client statement", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${receptionistToken}`);
      expect(res.status).toBe(200);
    });

    test("vet tech cannot retrieve a client statement", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${vetTechToken}`);
      expect(res.status).toBe(403);
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/client/${clientId}`);
      expect(res.status).toBe(401);
    });

    test("returns 404 for unknown client", async () => {
      const res = await request(app)
        .get(`${BASE}/client/000000000000000000000000`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });

    test("summary totals compute correctly", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      const { summary } = res.body;
      // subtotal: 75 + 50 = 125; tax: 4; total_charges: 129; payments: 50; balance: 79
      expect(summary.subtotal).toBeCloseTo(125, 5);
      expect(summary.tax_total).toBeCloseTo(4, 5);
      expect(summary.total_charges).toBeCloseTo(129, 5);
      expect(summary.total_payments).toBeCloseTo(50, 5);
      expect(summary.balance_due).toBeCloseTo(79, 5);
    });

    test("includes both recorded charges and the recorded payment", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.charges.length).toBe(2);
      expect(res.body.payments.length).toBe(1);
    });

    test("in-error charges are excluded from statement", async () => {
      // Mark first charge as in error
      const chargesRes = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      const firstId = chargesRes.body.charges[0]._id;

      await request(app)
        .put(`${SERVICES}/${firstId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "in error" });

      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.charges.length).toBe(1);
    });

    test("voided payments are excluded from statement", async () => {
      const paymentsRes = await request(app)
        .get(`${PAYMENTS}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      const paymentId = paymentsRes.body[0]._id;

      await request(app)
        .put(`${PAYMENTS}/${paymentId}/void`)
        .set("Authorization", `Bearer ${adminToken}`);

      const res = await request(app)
        .get(`${BASE}/client/${clientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.payments.length).toBe(0);
      expect(res.body.summary.total_payments).toBe(0);
      expect(res.body.summary.balance_due).toBeCloseTo(129, 5);
    });
  });

  // ─── CLIENT STATEMENT — PDF ───────────────────────────────────────────────

  describe("GET /client/:clientId/pdf", () => {
    test("returns PDF response with correct headers", async () => {
      const res = await request(app)
        .get(`${BASE}/client/${clientId}/pdf`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/application\/pdf/);
      expect(res.headers["content-disposition"]).toMatch(/attachment/);
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/client/${clientId}/pdf`);
      expect(res.status).toBe(401);
    });

    test("returns 404 for unknown client", async () => {
      const res = await request(app)
        .get(`${BASE}/client/000000000000000000000000/pdf`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });
  });

  // ─── PATIENT STATEMENT — JSON ─────────────────────────────────────────────

  describe("GET /patient/:patientId", () => {
    test("admin can retrieve a patient statement", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/${patientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("patient");
      expect(res.body).toHaveProperty("charges");
      expect(res.body).toHaveProperty("payments");
      expect(res.body).toHaveProperty("summary");
    });

    test("receptionist can retrieve a patient statement", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/${patientId}`)
        .set("Authorization", `Bearer ${receptionistToken}`);
      expect(res.status).toBe(200);
    });

    test("vet tech cannot retrieve a patient statement", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/${patientId}`)
        .set("Authorization", `Bearer ${vetTechToken}`);
      expect(res.status).toBe(403);
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/patient/${patientId}`);
      expect(res.status).toBe(401);
    });

    test("returns 404 for unknown patient", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/000000000000000000000000`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });

    test("patient statement scoped to that patient's charges and payments", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/${patientId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.charges.length).toBe(2);
      expect(res.body.payments.length).toBe(1);
      expect(res.body.summary.total_charges).toBeCloseTo(129, 5);
      expect(res.body.summary.total_payments).toBeCloseTo(50, 5);
      expect(res.body.summary.balance_due).toBeCloseTo(79, 5);
    });
  });

  // ─── PATIENT STATEMENT — PDF ──────────────────────────────────────────────

  describe("GET /patient/:patientId/pdf", () => {
    test("returns PDF response with correct headers", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/${patientId}/pdf`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/application\/pdf/);
      expect(res.headers["content-disposition"]).toMatch(/attachment/);
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/patient/${patientId}/pdf`);
      expect(res.status).toBe(401);
    });

    test("returns 404 for unknown patient", async () => {
      const res = await request(app)
        .get(`${BASE}/patient/000000000000000000000000/pdf`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });
  });
});
