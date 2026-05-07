import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/visits";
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

const seedFixtures = async (adminToken) => {
  const profileRes = await request(app)
    .get(`${USERS}/profile`)
    .set("Authorization", `Bearer ${adminToken}`);
  const providerId = profileRes.body._id;

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Visit",
      last_name: "Owner",
      email: "visit.owner@test.com",
      phone: "5550200001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Visit Pet",
      species: "feline",
      primary_client_id: clientRes.body._id,
    });

  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Visit Clinic",
      address_line1: "1 Visit St",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
    });

  const apptRes = await request(app)
    .post(APPOINTMENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      patient_id: patientRes.body._id,
      client_id: clientRes.body._id,
      location_id: locationRes.body._id,
      provider_id: providerId,
      scheduled_at: new Date().toISOString(),
    });

  return {
    clientId: clientRes.body._id,
    patientId: patientRes.body._id,
    locationId: locationRes.body._id,
    appointmentId: apptRes.body._id,
  };
};

const validVisit = (patientId, locationId, appointmentId) => ({
  patient_id: patientId,
  location_id: locationId,
  appointment_id: appointmentId,
  visit_date: "2026-06-15T09:00:00.000Z",
});

const createVisit = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create visit ────────────────────────────────────────────────────

describe("POST /api/v1/visits/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.vi.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.vi.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.vi.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.vi.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("create.vi.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates a visit for admin", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      adminToken,
      validVisit(patientId, locationId, appointmentId),
    );

    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.location_id).toBe(locationId);
    expect(res.body.status).toBe("in-progress");
  });

  it("returns 201 for veterinarian", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      vetToken,
      validVisit(patientId, locationId, appointmentId),
    );

    expect(res.status).toBe(201);
  });

  it("returns 201 for vet tech", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      vetTechToken,
      validVisit(patientId, locationId, appointmentId),
    );

    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(adminToken, {
      ...validVisit(patientId, locationId, appointmentId),
      chief_complaint: "Vomiting",
      weight_kg: 4.5,
      temperature_c: 38.5,
      heart_rate_bpm: 160,
      respiratory_rate: 24,
      subjective: "Owner reports vomiting x2 days",
      objective: "Alert, mild dehydration",
      assessment: "Gastroenteritis",
      plan: "Fluids and bland diet",
      additional_notes: "Follow up in 1 week",
      status: "in-progress",
    });

    expect(res.status).toBe(201);
    expect(res.body.chief_complaint).toBe("Vomiting");
    expect(res.body.weight_kg).toBe(4.5);
    expect(res.body.temperature_c).toBe(38.5);
    expect(res.body.heart_rate_bpm).toBe(160);
    expect(res.body.respiratory_rate).toBe(24);
    expect(res.body.subjective).toBe("Owner reports vomiting x2 days");
    expect(res.body.objective).toBe("Alert, mild dehydration");
    expect(res.body.assessment).toBe("Gastroenteritis");
    expect(res.body.plan).toBe("Fluids and bland diet");
    expect(res.body.additional_notes).toBe("Follow up in 1 week");
  });

  it("returns 400 if patient_id is missing", async () => {
    const { locationId, appointmentId } = fixtures;
    const { patient_id: _omit, ...data } = validVisit(
      "ignored",
      locationId,
      appointmentId,
    );
    const res = await createVisit(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if location_id is missing", async () => {
    const { patientId, appointmentId } = fixtures;
    const { location_id: _omit, ...data } = validVisit(
      patientId,
      "ignored",
      appointmentId,
    );
    const res = await createVisit(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if visit_date is missing", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const { visit_date: _omit, ...data } = validVisit(
      patientId,
      locationId,
      appointmentId,
    );
    const res = await createVisit(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if appointment_id is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { appointment_id: _omit, ...data } = validVisit(
      patientId,
      locationId,
      undefined,
    );
    const res = await createVisit(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid status", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(adminToken, {
      ...validVisit(patientId, locationId, appointmentId),
      status: "cancelled",
    });

    expect(res.status).toBe(400);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      receptionistToken,
      validVisit(patientId, locationId, appointmentId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      petOwnerToken,
      validVisit(patientId, locationId, appointmentId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const res = await request(app)
      .post(BASE)
      .send(validVisit(patientId, locationId, appointmentId));

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all visits ──────────────────────────────────────────────────

describe("GET /api/v1/visits/", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.vi.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("list.vi.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.vi.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("list.vi.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId, appointmentId } = fixtures;
    await createVisit(adminToken, {
      ...validVisit(patientId, locationId, appointmentId),
      visit_date: "2026-08-01T09:00:00.000Z",
    });
    await createVisit(adminToken, {
      ...validVisit(patientId, locationId, appointmentId),
      visit_date: "2026-08-02T09:00:00.000Z",
    });
  });

  it("returns 200 and array for admin", async () => {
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

  it("results are sorted by visit_date descending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const dates = res.body.map((v) => new Date(v.visit_date).getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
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

// ─── GET /:id — get visit by ID ───────────────────────────────────────────────

describe("GET /api/v1/visits/:id", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let visitId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.vi.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("getid.vi.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "getid.vi.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      adminToken,
      validVisit(patientId, locationId, appointmentId),
    );
    visitId = res.body._id;
  });

  it("returns 200 and the visit for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(visitId);
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .get(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${visitId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update visit ──────────────────────────────────────────────────

describe("PUT /api/v1/visits/:id", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let visitId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.vi.admin@example.com", "admin");
    vetToken = await seedAndAuth("put.vi.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("put.vi.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "put.vi.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId, appointmentId } = fixtures;
    const res = await createVisit(
      adminToken,
      validVisit(patientId, locationId, appointmentId),
    );
    visitId = res.body._id;
  });

  it("returns 200 and updates fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ chief_complaint: "Limping", weight_kg: 5.2 });

    expect(res.status).toBe(200);
    expect(res.body.chief_complaint).toBe("Limping");
    expect(res.body.weight_kg).toBe(5.2);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ subjective: "Presented with right forelimb lameness" });

    expect(res.status).toBe(200);
    expect(res.body.subjective).toBe("Presented with right forelimb lameness");
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ weight_kg: 6.1, heart_rate_bpm: 180 });

    expect(res.status).toBe(200);
    expect(res.body.weight_kg).toBe(6.1);
  });

  it("does not change fields that are not sent", async () => {
    await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ chief_complaint: "Original" });

    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ weight_kg: 4.0 });

    expect(res.status).toBe(200);
    expect(res.body.chief_complaint).toBe("Original");
    expect(res.body.weight_kg).toBe(4.0);
  });

  it("clears chief_complaint when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ chief_complaint: "Something" });

    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ chief_complaint: null });

    expect(res.status).toBe(200);
    expect(res.body.chief_complaint).toBeFalsy();
  });

  it("clears numeric vitals when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ weight_kg: 5.0, temperature_c: 38.5 });

    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ weight_kg: null, temperature_c: null });

    expect(res.status).toBe(200);
    expect(res.body.weight_kg).toBeUndefined();
    expect(res.body.temperature_c).toBeUndefined();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ chief_complaint: "Test" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ chief_complaint: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${visitId}`)
      .send({ chief_complaint: "Test" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/sign-off ────────────────────────────────────────────────────────

describe("PUT /api/v1/visits/:id/sign-off", () => {
  let adminToken;
  let vetToken;
  let vetUserId;
  let vetTechToken;
  let visitId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("signoff.vi.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("signoff.vi.vt@example.com", "vet tech");

    // Capture vet user ID so we can set them as rendering_provider
    const vetUser = await createUserInDB(
      "signoff.vi.vet@example.com",
      "Password123!",
      "veterinarian",
    );
    vetUserId = vetUser._id.toString();
    const vetLoginRes = await request(app)
      .post(`${USERS}/auth`)
      .send({ email: "signoff.vi.vet@example.com", password: "Password123!" });
    vetToken =
      vetLoginRes.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];

    fixtures = await seedFixtures(adminToken);
  });

  const makeVisit = async (renderingProviderId) => {
    const { patientId, locationId, appointmentId } = fixtures;
    const body = validVisit(patientId, locationId, appointmentId);
    if (renderingProviderId) body.rendering_provider_id = renderingProviderId;
    const res = await createVisit(adminToken, body);
    return res.body._id;
  };

  it("returns 200 and sets status to signed-off for admin", async () => {
    visitId = await makeVisit();

    const res = await request(app)
      .put(`${BASE}/${visitId}/sign-off`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("signed-off");
  });

  it("returns 200 for veterinarian who is the rendering provider", async () => {
    visitId = await makeVisit(vetUserId);

    const res = await request(app)
      .put(`${BASE}/${visitId}/sign-off`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("signed-off");
  });

  it("returns 403 for veterinarian who is NOT the rendering provider", async () => {
    visitId = await makeVisit(); // no rendering_provider_id set

    const res = await request(app)
      .put(`${BASE}/${visitId}/sign-off`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/sign-off`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    visitId = await makeVisit();

    const res = await request(app)
      .put(`${BASE}/${visitId}/sign-off`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    visitId = await makeVisit();

    const res = await request(app).put(`${BASE}/${visitId}/sign-off`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/reopen ──────────────────────────────────────────────────────────

describe("PUT /api/v1/visits/:id/reopen", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let visitId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("reopen.vi.admin@example.com", "admin");
    vetToken = await seedAndAuth("reopen.vi.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("reopen.vi.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "reopen.vi.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
  });

  const makeSignedOffVisit = async () => {
    const { patientId, locationId, appointmentId } = fixtures;
    const createRes = await createVisit(
      adminToken,
      validVisit(patientId, locationId, appointmentId),
    );
    const id = createRes.body._id;
    // Sign off as admin
    await request(app)
      .put(`${BASE}/${id}/sign-off`)
      .set("Authorization", `Bearer ${adminToken}`);
    return id;
  };

  it("returns 200 and sets status to in-progress for admin", async () => {
    visitId = await makeSignedOffVisit();

    const res = await request(app)
      .put(`${BASE}/${visitId}/reopen`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in-progress");
  });

  it("returns 200 for veterinarian", async () => {
    visitId = await makeSignedOffVisit();

    const res = await request(app)
      .put(`${BASE}/${visitId}/reopen`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in-progress");
  });

  it("returns 200 for vet tech", async () => {
    visitId = await makeSignedOffVisit();

    const res = await request(app)
      .put(`${BASE}/${visitId}/reopen`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in-progress");
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/reopen`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    visitId = await makeSignedOffVisit();

    const res = await request(app)
      .put(`${BASE}/${visitId}/reopen`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    visitId = await makeSignedOffVisit();

    const res = await request(app).put(`${BASE}/${visitId}/reopen`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /patient/:patientId ──────────────────────────────────────────────────

describe("GET /api/v1/visits/patient/:patientId", () => {
  let adminToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.vi.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "bypatient.vi.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth(
      "bypatient.vi.po@example.com",
      "pet owner",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId, appointmentId } = fixtures;
    await createVisit(adminToken, {
      ...validVisit(patientId, locationId, appointmentId),
      visit_date: "2026-09-01T09:00:00.000Z",
    });
    await createVisit(adminToken, {
      ...validVisit(patientId, locationId, appointmentId),
      visit_date: "2026-09-02T09:00:00.000Z",
    });
  });

  it("returns 200 and visits for that patient for admin", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    expect(res.body.every((v) => v.patient_id === patientId)).toBe(true);
  });

  it("returns empty array for a patient with no visits", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/000000000000000000000001`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const { patientId } = fixtures;
    const res = await request(app).get(`${BASE}/patient/${patientId}`);
    expect(res.status).toBe(401);
  });
});
