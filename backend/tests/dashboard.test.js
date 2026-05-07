import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/dashboard";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const LOCATIONS = "/api/v1/locations";
const APPOINTMENTS = "/api/v1/appointments";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const getStats = (token, query = "") =>
  request(app)
    .get(`${BASE}/stats${query}`)
    .set("Authorization", `Bearer ${token}`);

// ─── GET /api/v1/dashboard/stats ──────────────────────────────────────────────

describe("GET /api/v1/dashboard/stats", () => {
  let adminToken;
  let vetToken;

  beforeEach(async () => {
    adminToken = await seedAndAuth("dash.admin@example.com", "admin");
    vetToken = await seedAndAuth("dash.vet@example.com", "veterinarian");
  });

  // ── auth ──────────────────────────────────────────────────────────────────

  it("returns 401 for unauthenticated requests", async () => {
    const res = await request(app).get(`${BASE}/stats`);
    expect(res.status).toBe(401);
  });

  // ── basic shape ───────────────────────────────────────────────────────────

  it("returns 200 with correct response shape for admin", async () => {
    const res = await getStats(adminToken);
    expect(res.status).toBe(200);

    // stats object with all 9 scalar fields
    expect(res.body).toHaveProperty("stats");
    const { stats } = res.body;
    expect(stats).toHaveProperty("activePatients");
    expect(stats).toHaveProperty("todayAppointments");
    expect(stats).toHaveProperty("vaccinationsDue");
    expect(stats).toHaveProperty("openVisits");
    expect(stats).toHaveProperty("newPatientsThisMonth");
    expect(stats).toHaveProperty("appointmentsRemaining");
    expect(stats).toHaveProperty("overdueVaccinations");
    expect(stats).toHaveProperty("visitsOpenedToday");
    expect(stats).toHaveProperty("cancelledOrNoShow");

    // array fields
    expect(Array.isArray(res.body.todayAppts)).toBe(true);
    expect(Array.isArray(res.body.appointmentsByDay)).toBe(true);
    expect(Array.isArray(res.body.appointmentsByType)).toBe(true);
    expect(Array.isArray(res.body.paymentsByDay)).toBe(true);
    expect(Array.isArray(res.body.revenueByCategory)).toBe(true);

    // billingThisMonth object
    expect(res.body).toHaveProperty("billingThisMonth");
    expect(res.body.billingThisMonth).toHaveProperty("chargesTotal");
    expect(res.body.billingThisMonth).toHaveProperty("paymentsTotal");
  });

  it("returns 200 with correct response shape for veterinarian", async () => {
    const res = await getStats(vetToken);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("stats");
  });

  // ── all-zero on empty database ────────────────────────────────────────────

  it("returns all-zero stats on an empty database", async () => {
    const res = await getStats(adminToken);
    expect(res.status).toBe(200);
    const { stats } = res.body;
    expect(stats.activePatients).toBe(0);
    expect(stats.todayAppointments).toBe(0);
    expect(stats.vaccinationsDue).toBe(0);
    expect(stats.openVisits).toBe(0);
    expect(stats.newPatientsThisMonth).toBe(0);
    expect(stats.appointmentsRemaining).toBe(0);
    expect(stats.overdueVaccinations).toBe(0);
    expect(stats.visitsOpenedToday).toBe(0);
    expect(stats.cancelledOrNoShow).toBe(0);
    expect(res.body.todayAppts).toHaveLength(0);
    expect(res.body.billingThisMonth.chargesTotal).toBe(0);
    expect(res.body.billingThisMonth.paymentsTotal).toBe(0);
  });

  // ── activePatients count ──────────────────────────────────────────────────

  it("counts active patients correctly", async () => {
    const clientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Dash",
        last_name: "Owner",
        email: "dash.owner@test.com",
        phone: "5550200001",
      });
    const clientId = clientRes.body._id;

    // Create 2 active patients and 1 inactive
    await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Active Pet 1", species: "canine", primary_client_id: clientId });

    await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Active Pet 2", species: "feline", primary_client_id: clientId });

    const inactiveRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Inactive Pet", species: "canine", primary_client_id: clientId });

    await request(app)
      .put(`${PATIENTS}/${inactiveRes.body._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ is_active: false });

    const res = await getStats(adminToken);
    expect(res.status).toBe(200);
    expect(res.body.stats.activePatients).toBe(2);
  });

  // ── todayAppointments ─────────────────────────────────────────────────────

  it("counts today's non-cancelled/no-show appointments", async () => {
    const clientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Appt",
        last_name: "Owner",
        email: "appt.owner.dash@test.com",
        phone: "5550200002",
      });
    const clientId = clientRes.body._id;

    const patientRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Appt Pet", species: "canine", primary_client_id: clientId });
    const patientId = patientRes.body._id;

    const locationRes = await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dash Clinic",
        address_line1: "1 Dash St",
        city: "Springfield",
        state: "IL",
        zip_code: "62701",
      });
    const locationId = locationRes.body._id;

    const profileRes = await request(app)
      .get(`${USERS}/profile`)
      .set("Authorization", `Bearer ${adminToken}`);
    const providerId = profileRes.body._id;

    const now = new Date();
    const todayISO = now.toISOString();

    // Create one scheduled appointment today
    await request(app)
      .post(APPOINTMENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        client_id: clientId,
        location_id: locationId,
        provider_id: providerId,
        scheduled_at: todayISO,
        appointment_type: "wellness",
      });

    const res = await getStats(adminToken);
    expect(res.status).toBe(200);
    expect(res.body.stats.todayAppointments).toBeGreaterThanOrEqual(1);
    expect(res.body.todayAppts.length).toBeGreaterThanOrEqual(1);
  });

  // ── timezone parameter ────────────────────────────────────────────────────

  it("accepts a valid IANA timezone via ?tz param", async () => {
    const res = await getStats(adminToken, "?tz=America%2FLos_Angeles");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("stats");
  });

  it("returns 200 even with an invalid timezone (falls back gracefully)", async () => {
    const res = await getStats(adminToken, "?tz=Invalid%2FTimezone");
    // Should not crash — either falls back to UTC or ignores the bad tz
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("stats");
  });

  it("returns 200 with UTC timezone", async () => {
    const res = await getStats(adminToken, "?tz=UTC");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("stats");
  });
});
