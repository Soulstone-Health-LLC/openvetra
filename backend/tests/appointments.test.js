import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/appointments";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const LOCATIONS = "/api/v1/locations";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const seedFixtures = async (adminToken) => {
  // Get admin user ID to use as provider_id for appointments
  const profileRes = await request(app)
    .get(`${USERS}/profile`)
    .set("Authorization", `Bearer ${adminToken}`);
  const providerId = profileRes.body._id;

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Fixture",
      last_name: "Owner",
      email: "fixture.owner@test.com",
      phone: "5550100001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Fixture Pet",
      species: "canine",
      primary_client_id: clientRes.body._id,
    });

  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Fixture Clinic",
      address_line1: "1 Fixture St",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
    });

  return {
    clientId: clientRes.body._id,
    patientId: patientRes.body._id,
    locationId: locationRes.body._id,
    providerId,
  };
};

const validAppointment = (patientId, clientId, locationId, providerId) => ({
  patient_id: patientId,
  client_id: clientId,
  location_id: locationId,
  provider_id: providerId,
  scheduled_at: "2026-06-15T09:00:00.000Z",
  appointment_type: "wellness",
});

const createAppointment = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create appointment ──────────────────────────────────────────────

describe("POST /api/v1/appointments/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.ap.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.ap.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.ap.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.ap.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates an appointment for admin", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      adminToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );

    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.client_id).toBe(clientId);
    expect(res.body.location_id).toBe(locationId);
    expect(res.body.status).toBe("scheduled");
    expect(res.body.duration_minutes).toBe(30);
  });

  it("returns 201 for veterinarian", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      vetToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );

    expect(res.status).toBe(201);
  });

  it("returns 201 for receptionist", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      receptionistToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );

    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      duration_minutes: 60,
      status: "confirmed",
      reason: "Annual checkup",
      notes: "Bring vaccination records",
    });

    expect(res.status).toBe(201);
    expect(res.body.duration_minutes).toBe(60);
    expect(res.body.status).toBe("confirmed");
    expect(res.body.reason).toBe("Annual checkup");
    expect(res.body.notes).toBe("Bring vaccination records");
  });

  it("accepts all valid appointment_type values", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const types = [
      "wellness",
      "sick",
      "surgery",
      "dental",
      "follow-up",
      "vaccine",
      "other",
    ];

    for (const [i, appointment_type] of types.entries()) {
      const res = await createAppointment(adminToken, {
        ...validAppointment(patientId, clientId, locationId, providerId),
        scheduled_at: `2026-07-${String(i + 1).padStart(2, "0")}T09:00:00.000Z`,
        appointment_type,
      });

      expect(res.status).toBe(201);
    }
  });

  it("returns 400 if patient_id is missing", async () => {
    const { clientId, locationId, providerId } = fixtures;
    const { patient_id: _omit, ...data } = validAppointment(
      "ignored",
      clientId,
      locationId,
      providerId,
    );
    const res = await createAppointment(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if client_id is missing", async () => {
    const { patientId, locationId, providerId } = fixtures;
    const { client_id: _omit, ...data } = validAppointment(
      patientId,
      "ignored",
      locationId,
      providerId,
    );
    const res = await createAppointment(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if location_id is missing", async () => {
    const { patientId, clientId, providerId } = fixtures;
    const { location_id: _omit, ...data } = validAppointment(
      patientId,
      clientId,
      "ignored",
      providerId,
    );
    const res = await createAppointment(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if scheduled_at is missing", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const { scheduled_at: _omit, ...data } = validAppointment(
      patientId,
      clientId,
      locationId,
      providerId,
    );
    const res = await createAppointment(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if provider_id is missing", async () => {
    const { patientId, clientId, locationId } = fixtures;
    const { provider_id: _omit, ...data } = validAppointment(
      patientId,
      clientId,
      locationId,
      undefined,
    );
    const res = await createAppointment(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid appointment_type", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      appointment_type: "grooming",
    });

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid status", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      status: "pending",
    });

    expect(res.status).toBe(400);
  });

  it("returns 403 for vet tech", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      vetTechToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await request(app)
      .post(BASE)
      .send(validAppointment(patientId, clientId, locationId, providerId));

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all appointments ────────────────────────────────────────────

describe("GET /api/v1/appointments/", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.ap.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("list.ap.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.ap.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("list.ap.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);

    const { patientId, clientId, locationId, providerId } = fixtures;
    await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      scheduled_at: "2026-08-01T09:00:00.000Z",
    });
    await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      scheduled_at: "2026-08-02T09:00:00.000Z",
    });
  });

  it("returns 200 and array of appointments for admin", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(200);
  });

  it("results are sorted by scheduled_at ascending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const dates = res.body.map((a) => new Date(a.scheduled_at).getTime());
    expect(dates).toEqual([...dates].sort((a, b) => a - b));
  });

  it("returns 403 for pet owner", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── GET /:id — get appointment by ID ─────────────────────────────────────────

describe("GET /api/v1/appointments/:id", () => {
  let adminToken;
  let vetTechToken;
  let petOwnerToken;
  let appointmentId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.ap.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("getid.ap.vt@example.com", "vet tech");
    petOwnerToken = await seedAndAuth("getid.ap.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);

    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      adminToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );
    appointmentId = res.body._id;
  });

  it("returns 200 and the appointment for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(appointmentId);
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .get(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for pet owner", async () => {
    const res = await request(app)
      .get(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${appointmentId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update appointment ────────────────────────────────────────────

describe("PUT /api/v1/appointments/:id", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let appointmentId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.ap.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("put.ap.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "put.ap.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      adminToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );
    appointmentId = res.body._id;
  });

  it("returns 200 and updates fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Updated reason", duration_minutes: 45 });

    expect(res.status).toBe(200);
    expect(res.body.reason).toBe("Updated reason");
    expect(res.body.duration_minutes).toBe(45);
  });

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ notes: "Rescheduled" });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBe("Rescheduled");
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "New reason" });

    expect(res.status).toBe(200);
    expect(res.body.appointment_type).toBe("wellness");
  });

  it("clears notes when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "A note" });

    const res = await request(app)
      .put(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: null });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBeFalsy();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Test" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ reason: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}`)
      .send({ reason: "Test" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/status ──────────────────────────────────────────────────────────

describe("PUT /api/v1/appointments/:id/status", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let appointmentId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("status.ap.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("status.ap.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "status.ap.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      adminToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );
    appointmentId = res.body._id;
  });

  it("returns 200 and updates status for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "confirmed" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("confirmed");
  });

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}/status`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ status: "checked-in" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("checked-in");
  });

  it("accepts all valid status values", async () => {
    const statuses = [
      "confirmed",
      "checked-in",
      "being-seen",
      "checked-out",
      "cancelled",
      "no-show",
      "scheduled",
    ];

    for (const status of statuses) {
      const res = await request(app)
        .put(`${BASE}/${appointmentId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(status);
    }
  });

  it("returns 400 for invalid status value", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "pending" });

    expect(res.status).toBe(400);
  });

  it("returns 400 if status is missing", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(400);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "confirmed" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}/status`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ status: "confirmed" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${appointmentId}/status`)
      .send({ status: "confirmed" });

    expect(res.status).toBe(401);
  });
});

// ─── DELETE /:id ──────────────────────────────────────────────────────────────

describe("DELETE /api/v1/appointments/:id", () => {
  let adminToken;
  let superUserToken;
  let vetToken;
  let appointmentId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("del.ap.admin@example.com", "admin");
    superUserToken = await seedAndAuth("del.ap.su@example.com", "super user");
    vetToken = await seedAndAuth("del.ap.vet@example.com", "veterinarian");
    fixtures = await seedFixtures(adminToken);
  });

  const makeAppointment = async () => {
    const { patientId, clientId, locationId, providerId } = fixtures;
    const res = await createAppointment(
      adminToken,
      validAppointment(patientId, clientId, locationId, providerId),
    );
    return res.body._id;
  };

  it("returns 200 and deletes for admin", async () => {
    appointmentId = await makeAppointment();

    const res = await request(app)
      .delete(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Appointment deleted");

    const check = await request(app)
      .get(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(check.status).toBe(404);
  });

  it("returns 200 for super user", async () => {
    appointmentId = await makeAppointment();

    const res = await request(app)
      .delete(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .delete(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for veterinarian", async () => {
    appointmentId = await makeAppointment();

    const res = await request(app)
      .delete(`${BASE}/${appointmentId}`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    appointmentId = await makeAppointment();

    const res = await request(app).delete(`${BASE}/${appointmentId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /patient/:patientId — list appointments by patient ───────────────────

describe("GET /api/v1/appointments/patient/:patientId", () => {
  let adminToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.ap.admin@example.com", "admin");
    petOwnerToken = await seedAndAuth(
      "bypatient.ap.po@example.com",
      "pet owner",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, clientId, locationId, providerId } = fixtures;
    await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      scheduled_at: "2026-09-01T09:00:00.000Z",
    });
    await createAppointment(adminToken, {
      ...validAppointment(patientId, clientId, locationId, providerId),
      scheduled_at: "2026-09-02T09:00:00.000Z",
    });
  });

  it("returns 200 and appointments for that patient for admin", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    expect(res.body.every((a) => a.patient_id === patientId)).toBe(true);
  });

  it("returns empty array for a patient with no appointments", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/000000000000000000000001`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 200 for any authenticated user (pet owner — portal access)", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 401 with no token", async () => {
    const { patientId } = fixtures;
    const res = await request(app).get(`${BASE}/patient/${patientId}`);
    expect(res.status).toBe(401);
  });
});
