import request from "supertest";
import mongoose from "mongoose";
import app from "../app.js";
import { createUserInDB } from "./setup.js";
import Client from "../models/clientModel.js";

const BASE = "/api/v1/portal";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const APPOINTMENTS = "/api/v1/appointments";
const VACCINATIONS = "/api/v1/vaccinations";
const VISITS = "/api/v1/visits";
const PRESCRIPTIONS = "/api/v1/prescriptions";
const LOCATIONS = "/api/v1/locations";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const seedAndAuthWithId = async (email, role, password = "Password123!") => {
  const user = await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  const token = res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
  return { token, userId: user._id };
};

// ─── PORTAL ───────────────────────────────────────────────────────────────────

describe("GET /api/v1/portal", () => {
  let adminToken;
  let petOwnerToken, petOwnerUserId;
  let otherPetOwnerToken;
  let locationId, clientId, patientId;
  let otherClientId, otherPatientId;
  let providerId, appointmentId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("portal.admin@test.com", "admin");
    ({ token: petOwnerToken, userId: petOwnerUserId } = await seedAndAuthWithId(
      "portal.petowner@test.com",
      "pet owner",
    ));
    otherPetOwnerToken = await seedAndAuth(
      "portal.other@test.com",
      "pet owner",
    );

    // Create location
    const locRes = await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Portal Clinic",
        address_line1: "1 Portal St",
        city: "Pettown",
        state: "TX",
        zip_code: "75001",
      });
    locationId = locRes.body._id;

    // Create client for petOwner and link portal_user_id directly via Mongoose
    const clientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Portal",
        last_name: "Owner",
        email: "portal.owner@test.com",
        phone: "5550300001",
      });
    clientId = clientRes.body._id;
    await Client.findByIdAndUpdate(clientId, {
      portal_user_id: petOwnerUserId,
    });

    // Create a second client for "other" pet owner (intentionally NOT linked)
    const otherClientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Other",
        last_name: "Owner",
        email: "other.portal.owner@test.com",
        phone: "5550300002",
      });
    otherClientId = otherClientRes.body._id;

    // Create patient owned by the first client
    const patientRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "PortalPet",
        species: "feline",
        primary_client_id: clientId,
      });
    patientId = patientRes.body._id;

    // Create patient owned by the other client
    const otherPatientRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "OtherPet",
        species: "canine",
        primary_client_id: otherClientId,
      });
    otherPatientId = otherPatientRes.body._id;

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

  // ─── ACCESS CONTROL ───────────────────────────────────────────────────────

  describe("access control", () => {
    test("admin cannot access portal routes", async () => {
      const res = await request(app)
        .get(`${BASE}/patients`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(403);
    });

    test("unauthenticated request returns 401", async () => {
      const res = await request(app).get(`${BASE}/patients`);
      expect(res.status).toBe(401);
    });

    test("pet owner with no linked client returns 403", async () => {
      // otherPetOwnerToken has no linked client
      const res = await request(app)
        .get(`${BASE}/patients`)
        .set("Authorization", `Bearer ${otherPetOwnerToken}`);
      expect(res.status).toBe(403);
    });
  });

  // ─── GET /portal/patients ─────────────────────────────────────────────────

  describe("GET /portal/patients", () => {
    test("pet owner can list own pets", async () => {
      const res = await request(app)
        .get(`${BASE}/patients`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(1);
      expect(res.body[0].name).toBe("PortalPet");
    });

    test("only returns active patients", async () => {
      // Deactivate the patient via admin (set is_active = false)
      // Patient model has is_active but no deactivate route exposed yet — update directly
      await request(app)
        .put(`${PATIENTS}/${patientId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ is_active: false });

      const res = await request(app)
        .get(`${BASE}/patients`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });
  });

  // ─── GET /portal/patients/:id ─────────────────────────────────────────────

  describe("GET /portal/patients/:id", () => {
    test("pet owner can view own pet profile with health summary", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("name", "PortalPet");
      expect(res.body).toHaveProperty("health_summary");
      expect(res.body.health_summary).toHaveProperty("last_visit_date");
      expect(res.body.health_summary).toHaveProperty(
        "active_prescription_count",
      );
      expect(res.body.health_summary).toHaveProperty("next_vaccination_due");
    });

    test("pet owner cannot view another client's pet", async () => {
      // otherPatientId belongs to otherClientId, not linked to petOwner
      const res = await request(app)
        .get(`${BASE}/patients/${otherPatientId}`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(403);
    });

    test("health summary reflects actual clinical data", async () => {
      // Add a completed visit and an active prescription
      await request(app)
        .post(VISITS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          appointment_id: appointmentId,
          visit_date: new Date().toISOString(),
          weight_kg: 4.5,
          status: "signed-off",
          assessment: "Healthy cat",
        });

      await request(app)
        .post(PRESCRIPTIONS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          medication_name: "Amoxicillin",
          dosage: "10 mg/kg",
          frequency: "twice daily",
          quantity: "14 tablets",
          start_date: new Date().toISOString(),
        });

      const res = await request(app)
        .get(`${BASE}/patients/${patientId}`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.body.health_summary.last_visit_date).not.toBeNull();
      expect(res.body.health_summary.last_vitals.weight_kg).toBeCloseTo(4.5, 1);
      expect(res.body.health_summary.active_prescription_count).toBe(1);
    });
  });

  // ─── GET /portal/patients/:id/appointments ────────────────────────────────

  describe("GET /portal/patients/:id/appointments", () => {
    beforeEach(async () => {
      await request(app)
        .post(APPOINTMENTS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          client_id: clientId,
          location_id: locationId,
          provider_id: providerId,
          scheduled_at: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          appointment_type: "wellness",
        });
    });

    test("pet owner can list own pet's appointments", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/appointments`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
      expect(res.body.some((a) => a.appointment_type === "wellness")).toBe(
        true,
      );
    });

    test("pet owner cannot list another client's pet appointments", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${otherPatientId}/appointments`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(403);
    });
  });

  // ─── GET /portal/patients/:id/vaccinations ────────────────────────────────

  describe("GET /portal/patients/:id/vaccinations", () => {
    beforeEach(async () => {
      await request(app)
        .post(VACCINATIONS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          vaccine_name: "Rabies 1-Year",
          administered_at: new Date().toISOString(),
          due_date: new Date(
            Date.now() + 365 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        });
    });

    test("pet owner can list own pet's vaccinations", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/vaccinations`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(1);
      expect(res.body[0].vaccine_name).toBe("Rabies 1-Year");
    });

    test("pet owner cannot list another client's pet vaccinations", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${otherPatientId}/vaccinations`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(403);
    });
  });

  // ─── GET /portal/patients/:id/visits ─────────────────────────────────────

  describe("GET /portal/patients/:id/visits", () => {
    let visitId;

    beforeEach(async () => {
      const visitRes = await request(app)
        .post(VISITS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          appointment_id: appointmentId,
          visit_date: new Date().toISOString(),
          status: "signed-off",
          chief_complaint: "Sneezing",
          subjective: "Owner reports frequent sneezing for 3 days",
          objective: "Mild nasal discharge observed",
          assessment: "Suspected upper respiratory infection",
          plan: "Prescribe antibiotics for 7 days",
        });
      visitId = visitRes.body._id;
    });

    test("pet owner can list own pet's visit summaries", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/visits`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(1);
    });

    test("SOAP assessment is included in visit summaries", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/visits`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.body[0]).toHaveProperty(
        "assessment",
        "Suspected upper respiratory infection",
      );
    });

    test("raw SOAP subjective, objective, and plan are NOT exposed", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/visits`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      const visit = res.body[0];
      expect(visit).not.toHaveProperty("subjective");
      expect(visit).not.toHaveProperty("objective");
      expect(visit).not.toHaveProperty("plan");
    });

    test("only completed visits are returned", async () => {
      // Add an in-progress visit — should not appear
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

      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/visits`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.body.length).toBe(1);
      res.body.forEach((v) => expect(v.status).toBe("signed-off"));
    });

    test("pet owner cannot list another client's pet visits", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${otherPatientId}/visits`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(403);
    });
  });

  // ─── GET /portal/patients/:id/prescriptions ───────────────────────────────

  describe("GET /portal/patients/:id/prescriptions", () => {
    beforeEach(async () => {
      // Create an active and a discontinued prescription
      await Promise.all([
        request(app)
          .post(PRESCRIPTIONS)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            patient_id: patientId,
            location_id: locationId,
            medication_name: "Amoxicillin",
            dosage: "10 mg/kg",
            frequency: "twice daily",
            quantity: "14 tablets",
            start_date: new Date().toISOString(),
            status: "active",
          }),
        request(app)
          .post(PRESCRIPTIONS)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            patient_id: patientId,
            location_id: locationId,
            medication_name: "Prednisolone",
            dosage: "1 mg/kg",
            frequency: "once daily",
            quantity: "30 tablets",
            start_date: new Date(
              Date.now() - 60 * 24 * 60 * 60 * 1000,
            ).toISOString(),
            status: "discontinued",
          }),
      ]);
    });

    test("pet owner can list own pet's active prescriptions", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/prescriptions`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    test("only active prescriptions are returned", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${patientId}/prescriptions`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.body.length).toBe(1);
      expect(res.body[0].medication_name).toBe("Amoxicillin");
      res.body.forEach((p) => expect(p.status).toBe("active"));
    });

    test("pet owner cannot list another client's pet prescriptions", async () => {
      const res = await request(app)
        .get(`${BASE}/patients/${otherPatientId}/prescriptions`)
        .set("Authorization", `Bearer ${petOwnerToken}`);
      expect(res.status).toBe(403);
    });
  });
});
