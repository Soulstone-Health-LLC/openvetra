import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/reports";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const APPOINTMENTS = "/api/v1/appointments";
const VACCINATIONS = "/api/v1/vaccinations";
const VISITS = "/api/v1/visits";
const SERVICES = "/api/v1/services";
const PAYMENTS = "/api/v1/payments";
const DIAGNOSES = "/api/v1/diagnoses";
const LOCATIONS = "/api/v1/locations";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

// ─── REPORTS ──────────────────────────────────────────────────────────────────

describe("GET /api/v1/reports — additional endpoints", () => {
  let adminToken, superUserToken, vetToken, vetTechToken, receptionistToken;
  let locationId, clientId, patientId;
  let providerId, appointmentId;

  beforeEach(async () => {
    [adminToken, superUserToken, vetToken, vetTechToken, receptionistToken] =
      await Promise.all([
        seedAndAuth("rep.admin@test.com", "admin"),
        seedAndAuth("rep.super@test.com", "super user"),
        seedAndAuth("rep.vet@test.com", "veterinarian"),
        seedAndAuth("rep.tech@test.com", "vet tech"),
        seedAndAuth("rep.recep@test.com", "receptionist"),
      ]);

    // Create shared location
    const locRes = await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Report Clinic",
        address_line1: "9 Stat Ave",
        city: "Datatown",
        state: "TX",
        zip_code: "75001",
      });
    locationId = locRes.body._id;

    // Create shared client + patient
    const clientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Report",
        last_name: "Owner",
        email: "report.owner@test.com",
        phone: "5550400001",
      });
    clientId = clientRes.body._id;

    const patientRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "ReportPet",
        species: "canine",
        primary_client_id: clientId,
      });
    patientId = patientRes.body._id;

    // Get admin profile for provider_id and create a shared appointment
    const profileRes = await request(app)
      .get(`${USERS}/profile`)
      .set("Authorization", `Bearer ${adminToken}`);
    providerId = profileRes.body._id;

    const apptRes = await request(app)
      .post(APPOINTMENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        client_id: clientId,
        location_id: locationId,
        provider_id: providerId,
        scheduled_at: new Date().toISOString(),
        appointment_type: "wellness",
      });
    appointmentId = apptRes.body._id;
  });

  // ─── GET /reports/appointments ──────────────────────────────────────────────

  describe("GET /reports/appointments", () => {
    beforeEach(async () => {
      await request(app)
        .post(APPOINTMENTS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          client_id: clientId,
          location_id: locationId,
          provider_id: providerId,
          scheduled_at: new Date().toISOString(),
          appointment_type: "wellness",
        });
    });

    test("admin can access appointments report", async () => {
      const res = await request(app)
        .get(`${BASE}/appointments`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("period");
      expect(res.body).toHaveProperty("results");
      expect(Array.isArray(res.body.results)).toBe(true);
    });

    test("super user can access appointments report", async () => {
      const res = await request(app)
        .get(`${BASE}/appointments`)
        .set("Authorization", `Bearer ${superUserToken}`);
      expect(res.status).toBe(200);
    });

    test("veterinarian can access appointments report", async () => {
      const res = await request(app)
        .get(`${BASE}/appointments`)
        .set("Authorization", `Bearer ${vetToken}`);
      expect(res.status).toBe(200);
    });

    test("vet tech cannot access appointments report", async () => {
      const res = await request(app)
        .get(`${BASE}/appointments`)
        .set("Authorization", `Bearer ${vetTechToken}`);
      expect(res.status).toBe(403);
    });

    test("receptionist cannot access appointments report", async () => {
      const res = await request(app)
        .get(`${BASE}/appointments`)
        .set("Authorization", `Bearer ${receptionistToken}`);
      expect(res.status).toBe(403);
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/appointments`);
      expect(res.status).toBe(401);
    });

    test("seeded appointment appears in by_type grouping", async () => {
      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/appointments?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      const wellnessEntry = res.body.results.find(
        (e) => e.appointment_type === "wellness",
      );
      expect(wellnessEntry).toBeDefined();
    });
  });

  // ─── GET /reports/vaccinations-due ──────────────────────────────────────────

  describe("GET /reports/vaccinations-due", () => {
    beforeEach(async () => {
      // Create a vaccination due in 30 days
      const dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await request(app)
        .post(VACCINATIONS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          vaccine_name: "Rabies",
          administered_at: new Date().toISOString(),
          due_date: dueDate.toISOString(),
        });
    });

    test("admin can access vaccinations-due report", async () => {
      const res = await request(app)
        .get(`${BASE}/vaccinations-due`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    test("vet tech can access vaccinations-due report", async () => {
      const res = await request(app)
        .get(`${BASE}/vaccinations-due`)
        .set("Authorization", `Bearer ${vetTechToken}`);
      expect(res.status).toBe(200);
    });

    test("receptionist cannot access vaccinations-due report", async () => {
      const res = await request(app)
        .get(`${BASE}/vaccinations-due`)
        .set("Authorization", `Bearer ${receptionistToken}`);
      expect(res.status).toBe(403);
    });

    test("upcoming vaccination appears in results", async () => {
      const res = await request(app)
        .get(`${BASE}/vaccinations-due?days_ahead=60`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty("vaccine_name", "Rabies");
    });

    test("vaccination outside window is excluded", async () => {
      const res = await request(app)
        .get(`${BASE}/vaccinations-due?days_ahead=10`)
        .set("Authorization", `Bearer ${adminToken}`);
      // Due date is in 30 days; 10-day window should exclude it
      const rabies = res.body.find((v) => v.vaccine_name === "Rabies");
      expect(rabies).toBeUndefined();
    });

    test("overdue vaccination (past due_date) is always included", async () => {
      // Create an overdue vaccination
      const pastDue = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      await request(app)
        .post(VACCINATIONS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          vaccine_name: "DHPP",
          administered_at: new Date(
            Date.now() - 365 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          due_date: pastDue.toISOString(),
        });

      const res = await request(app)
        .get(`${BASE}/vaccinations-due?days_ahead=1`)
        .set("Authorization", `Bearer ${adminToken}`);
      const dhpp = res.body.find((v) => v.vaccine_name === "DHPP");
      expect(dhpp).toBeDefined();
    });
  });

  // ─── GET /reports/patient-activity ──────────────────────────────────────────

  describe("GET /reports/patient-activity", () => {
    beforeEach(async () => {
      // Create a signed-off visit
      await request(app)
        .post(VISITS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          appointment_id: appointmentId,
          visit_date: new Date().toISOString(),
          status: "signed-off",
        });
    });

    test("admin can access patient-activity report", async () => {
      const res = await request(app)
        .get(`${BASE}/patient-activity`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("period");
      expect(res.body).toHaveProperty("results");
      expect(Array.isArray(res.body.results)).toBe(true);
    });

    test("veterinarian can access patient-activity report", async () => {
      const res = await request(app)
        .get(`${BASE}/patient-activity`)
        .set("Authorization", `Bearer ${vetToken}`);
      expect(res.status).toBe(200);
    });

    test("vet tech cannot access patient-activity report", async () => {
      const res = await request(app)
        .get(`${BASE}/patient-activity`)
        .set("Authorization", `Bearer ${vetTechToken}`);
      expect(res.status).toBe(403);
    });

    test("signed-off visit appears in patient activity results", async () => {
      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/patient-activity?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.results.length).toBeGreaterThan(0);
      const entry = res.body.results[0];
      expect(entry).toHaveProperty("patient_name");
      expect(entry).toHaveProperty("visit_count");
      expect(entry).toHaveProperty("last_visit");
    });

    test("only signed-off visits are counted", async () => {
      // Add an in-progress visit — should not appear in activity
      await request(app)
        .post(VISITS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          appointment_id: appointmentId,
          visit_date: new Date().toISOString(),
          status: "in-progress",
        });

      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/patient-activity?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      const entry = res.body.results.find(
        (r) => r.patient_name === "ReportPet",
      );
      // visit_count should be 1 (only the signed-off one)
      expect(entry.visit_count).toBe(1);
    });
  });

  // ─── GET /reports/services-rendered ─────────────────────────────────────────

  describe("GET /reports/services-rendered", () => {
    beforeEach(async () => {
      await Promise.all([
        request(app)
          .post(SERVICES)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            client_id: clientId,
            patient_id: patientId,
            location_id: locationId,
            service_name: "Physical Exam",
            quantity: 1,
            unit_price: 75,
          }),
        request(app)
          .post(SERVICES)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            client_id: clientId,
            patient_id: patientId,
            location_id: locationId,
            service_name: "Physical Exam",
            quantity: 2,
            unit_price: 75,
          }),
      ]);
    });

    test("admin can access services-rendered report", async () => {
      const res = await request(app)
        .get(`${BASE}/services-rendered`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("period");
      expect(res.body).toHaveProperty("results");
      expect(Array.isArray(res.body.results)).toBe(true);
    });

    test("super user can access services-rendered report", async () => {
      const res = await request(app)
        .get(`${BASE}/services-rendered`)
        .set("Authorization", `Bearer ${superUserToken}`);
      expect(res.status).toBe(200);
    });

    test("veterinarian cannot access services-rendered report", async () => {
      const res = await request(app)
        .get(`${BASE}/services-rendered`)
        .set("Authorization", `Bearer ${vetToken}`);
      expect(res.status).toBe(403);
    });

    test("services are grouped and totalled correctly", async () => {
      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/services-rendered?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      const examEntry = res.body.results.find(
        (r) => r.service_name === "Physical Exam",
      );
      expect(examEntry).toBeDefined();
      expect(examEntry.count).toBe(2);
      expect(examEntry.total_quantity).toBe(3); // 1 + 2
    });

    test("response does not include monetary totals", async () => {
      const res = await request(app)
        .get(`${BASE}/services-rendered`)
        .set("Authorization", `Bearer ${adminToken}`);
      res.body.results.forEach((r) => {
        expect(r).not.toHaveProperty("total_amount");
        expect(r).not.toHaveProperty("unit_price");
        expect(r).not.toHaveProperty("subtotal");
      });
    });
  });

  // ─── GET /reports/revenue-summary ───────────────────────────────────────────

  describe("GET /reports/revenue-summary", () => {
    beforeEach(async () => {
      // Create a charge: $75
      await request(app)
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
        });
      // Record a payment: $50
      await request(app)
        .post(PAYMENTS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          client_id: clientId,
          location_id: locationId,
          amount: 50,
          payment_method: "cash",
          payment_date: new Date().toISOString(),
        });
    });

    test("admin can access revenue-summary report", async () => {
      const res = await request(app)
        .get(`${BASE}/revenue-summary`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("total_charges");
      expect(res.body).toHaveProperty("total_payments");
      expect(res.body).toHaveProperty("balance_due");
    });

    test("super user can access revenue-summary report", async () => {
      const res = await request(app)
        .get(`${BASE}/revenue-summary`)
        .set("Authorization", `Bearer ${superUserToken}`);
      expect(res.status).toBe(200);
    });

    test("veterinarian cannot access revenue-summary report", async () => {
      const res = await request(app)
        .get(`${BASE}/revenue-summary`)
        .set("Authorization", `Bearer ${vetToken}`);
      expect(res.status).toBe(403);
    });

    test("revenue summary computes balance correctly", async () => {
      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/revenue-summary?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.total_charges).toBeCloseTo(75, 5);
      expect(res.body.total_payments).toBeCloseTo(50, 5);
      expect(res.body.balance_due).toBeCloseTo(25, 5);
    });

    test("returns zeros when no data in period", async () => {
      const from = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const to = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/revenue-summary?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.total_charges).toBe(0);
      expect(res.body.total_payments).toBe(0);
      expect(res.body.balance_due).toBe(0);
    });
  });

  // ─── GET /reports/top-diagnoses ─────────────────────────────────────────────

  describe("GET /reports/top-diagnoses", () => {
    beforeEach(async () => {
      // Create 3 diagnoses: "Otitis" x2, "Dermatitis" x1
      await Promise.all([
        request(app)
          .post(DIAGNOSES)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            patient_id: patientId,
            description: "Otitis Externa",
            diagnosed_at: new Date().toISOString(),
          }),
        request(app)
          .post(DIAGNOSES)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            patient_id: patientId,
            description: "Otitis Externa",
            diagnosed_at: new Date().toISOString(),
          }),
        request(app)
          .post(DIAGNOSES)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            patient_id: patientId,
            description: "Allergic Dermatitis",
            diagnosed_at: new Date().toISOString(),
          }),
      ]);
    });

    test("admin can access top-diagnoses report", async () => {
      const res = await request(app)
        .get(`${BASE}/top-diagnoses`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("period");
      expect(res.body).toHaveProperty("results");
      expect(Array.isArray(res.body.results)).toBe(true);
    });

    test("veterinarian can access top-diagnoses report", async () => {
      const res = await request(app)
        .get(`${BASE}/top-diagnoses`)
        .set("Authorization", `Bearer ${vetToken}`);
      expect(res.status).toBe(200);
    });

    test("vet tech cannot access top-diagnoses report", async () => {
      const res = await request(app)
        .get(`${BASE}/top-diagnoses`)
        .set("Authorization", `Bearer ${vetTechToken}`);
      expect(res.status).toBe(403);
    });

    test("diagnoses are ranked by frequency", async () => {
      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/top-diagnoses?from=${from}&to=${to}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.results[0].description).toBe("Otitis Externa");
      expect(res.body.results[0].count).toBe(2);
      expect(res.body.results[1].description).toBe("Allergic Dermatitis");
      expect(res.body.results[1].count).toBe(1);
    });

    test("limit parameter is respected", async () => {
      const from = new Date(Date.now() - 60 * 1000).toISOString();
      const to = new Date(Date.now() + 60 * 1000).toISOString();
      const res = await request(app)
        .get(`${BASE}/top-diagnoses?from=${from}&to=${to}&limit=1`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.body.results.length).toBe(1);
      expect(res.body.results[0].description).toBe("Otitis Externa");
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/top-diagnoses`);
      expect(res.status).toBe(401);
    });
  });
});
