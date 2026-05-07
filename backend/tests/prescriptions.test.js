import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/prescriptions";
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
  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Rx",
      last_name: "Owner",
      email: "rx.owner@test.com",
      phone: "5550003001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Rx Pet",
      species: "feline",
      primary_client_id: clientRes.body._id,
    });

  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Rx Clinic",
      address_line1: "1 Rx St",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
    });

  return {
    clientId: clientRes.body._id,
    patientId: patientRes.body._id,
    locationId: locationRes.body._id,
  };
};

const validPrescription = (patientId, locationId) => ({
  patient_id: patientId,
  location_id: locationId,
  medication_name: "Amoxicillin",
  dosage: "10 mg/kg",
  frequency: "twice daily",
  quantity: "30 tablets",
  start_date: "2026-06-15T00:00:00.000Z",
});

const createPrescription = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create prescription ────────────────────────────────────────────

describe("POST /api/v1/prescriptions/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.rx.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.rx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.rx.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.rx.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("create.rx.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates a prescription for admin", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      adminToken,
      validPrescription(patientId, locationId),
    );

    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.medication_name).toBe("Amoxicillin");
    expect(res.body.status).toBe("active");
    expect(res.body.refills).toBe(0);
  });

  it("returns 201 for veterinarian", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      vetToken,
      validPrescription(patientId, locationId),
    );

    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      route: "oral",
      refills: 2,
      end_date: "2026-07-15T00:00:00.000Z",
      notes: "Give with food",
      status: "active",
    });

    expect(res.status).toBe(201);
    expect(res.body.route).toBe("oral");
    expect(res.body.refills).toBe(2);
    expect(res.body.end_date).toBeTruthy();
    expect(res.body.notes).toBe("Give with food");
  });

  it("accepts all valid route values", async () => {
    const { patientId, locationId } = fixtures;
    const routes = [
      "oral",
      "topical",
      "injectable",
      "ophthalmic",
      "otic",
      "other",
    ];

    for (const [i, route] of routes.entries()) {
      const res = await createPrescription(adminToken, {
        ...validPrescription(patientId, locationId),
        medication_name: `Med ${i}`,
        route,
      });

      expect(res.status).toBe(201);
    }
  });

  it("returns 400 if patient_id is missing", async () => {
    const { locationId } = fixtures;
    const { patient_id: _omit, ...data } = validPrescription(
      "ignored",
      locationId,
    );
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if location_id is missing", async () => {
    const { patientId } = fixtures;
    const { location_id: _omit, ...data } = validPrescription(
      patientId,
      "ignored",
    );
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if medication_name is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { medication_name: _omit, ...data } = validPrescription(
      patientId,
      locationId,
    );
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if dosage is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { dosage: _omit, ...data } = validPrescription(patientId, locationId);
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if frequency is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { frequency: _omit, ...data } = validPrescription(
      patientId,
      locationId,
    );
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if quantity is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { quantity: _omit, ...data } = validPrescription(
      patientId,
      locationId,
    );
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if start_date is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { start_date: _omit, ...data } = validPrescription(
      patientId,
      locationId,
    );
    const res = await createPrescription(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid route", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      route: "intravenous",
    });

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid status", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      status: "expired",
    });

    expect(res.status).toBe(400);
  });

  it("returns 403 for vet tech", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      vetTechToken,
      validPrescription(patientId, locationId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      receptionistToken,
      validPrescription(patientId, locationId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      petOwnerToken,
      validPrescription(patientId, locationId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const { patientId, locationId } = fixtures;
    const res = await request(app)
      .post(BASE)
      .send(validPrescription(patientId, locationId));

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all prescriptions ──────────────────────────────────────────

describe("GET /api/v1/prescriptions/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.rx.admin@example.com", "admin");
    vetToken = await seedAndAuth("list.rx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("list.rx.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.rx.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      start_date: "2026-08-01T00:00:00.000Z",
    });
    await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      medication_name: "Prednisone",
      start_date: "2026-08-02T00:00:00.000Z",
    });
  });

  it("returns 200 and array for admin", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
  });

  it("results are sorted by start_date descending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const dates = res.body.data.map((p) => new Date(p.start_date).getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── GET /:id — get prescription by ID ───────────────────────────────────────

describe("GET /api/v1/prescriptions/:id", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let prescriptionId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.rx.admin@example.com", "admin");
    vetToken = await seedAndAuth("getid.rx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("getid.rx.vt@example.com", "vet tech");
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      adminToken,
      validPrescription(patientId, locationId),
    );
    prescriptionId = res.body._id;
  });

  it("returns 200 and the prescription for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(prescriptionId);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .get(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .get(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${prescriptionId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update prescription ──────────────────────────────────────────

describe("PUT /api/v1/prescriptions/:id", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let prescriptionId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.rx.admin@example.com", "admin");
    vetToken = await seedAndAuth("put.rx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("put.rx.vt@example.com", "vet tech");
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      adminToken,
      validPrescription(patientId, locationId),
    );
    prescriptionId = res.body._id;
  });

  it("returns 200 and updates fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ dosage: "20 mg/kg", refills: 1 });

    expect(res.status).toBe(200);
    expect(res.body.dosage).toBe("20 mg/kg");
    expect(res.body.refills).toBe(1);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ notes: "Updated instructions" });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBe("Updated instructions");
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "A note" });

    expect(res.status).toBe(200);
    expect(res.body.medication_name).toBe("Amoxicillin");
    expect(res.body.frequency).toBe("twice daily");
  });

  it("clears notes when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "A note" });

    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: null });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBeFalsy();
  });

  it("clears end_date when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ end_date: "2026-07-15T00:00:00.000Z" });

    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ end_date: null });

    expect(res.status).toBe(200);
    expect(res.body.end_date).toBeFalsy();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Test" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ notes: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}`)
      .send({ notes: "Test" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/status ──────────────────────────────────────────────────────────

describe("PUT /api/v1/prescriptions/:id/status", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let prescriptionId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("status.rx.admin@example.com", "admin");
    vetToken = await seedAndAuth("status.rx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("status.rx.vt@example.com", "vet tech");
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    const res = await createPrescription(
      adminToken,
      validPrescription(patientId, locationId),
    );
    prescriptionId = res.body._id;
  });

  it("returns 200 and updates status for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "completed" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("completed");
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ status: "discontinued" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("discontinued");
  });

  it("accepts all valid status values", async () => {
    const statuses = ["completed", "discontinued", "active", "in error"];

    for (const status of statuses) {
      const res = await request(app)
        .put(`${BASE}/${prescriptionId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(status);
    }
  });

  it("returns 400 for invalid status value", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "expired" });

    expect(res.status).toBe(400);
  });

  it("returns 400 if status is missing", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(400);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "completed" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ status: "completed" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .send({ status: "completed" });

    expect(res.status).toBe(401);
  });
});

// ─── GET /patient/:patientId ──────────────────────────────────────────────────

describe("GET /api/v1/prescriptions/patient/:patientId", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.rx.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("bypatient.rx.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "bypatient.rx.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      start_date: "2026-09-01T00:00:00.000Z",
    });
    await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      medication_name: "Prednisone",
      start_date: "2026-09-02T00:00:00.000Z",
    });
  });

  it("returns 200 and prescriptions for that patient for admin", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    expect(res.body.every((p) => p.patient_id === patientId)).toBe(true);
  });

  it("returns empty array for a patient with no prescriptions", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/000000000000000000000001`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 403 for vet tech", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const { patientId } = fixtures;
    const res = await request(app).get(`${BASE}/patient/${patientId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/post ─────────────────────────────────────────────────────────────

describe("PUT /api/v1/prescriptions/:id/post", () => {
  let adminToken, vetToken;
  let fixtures, prescriptionId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("post.rx.admin@example.com", "admin"),
      seedAndAuth("post.rx.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      unit_price: 45,
    });
    prescriptionId = res.body._id;
  });

  it("admin can post a prescription", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(201);
    expect(res.body.charge.status).toBe("posted");
  });

  it("veterinarian can post a prescription", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/post`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(201);
  });

  it("returns 409 when already posted", async () => {
    await request(app)
      .put(`${BASE}/${prescriptionId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
  });

  it("returns 400 when status is in error", async () => {
    await request(app)
      .put(`${BASE}/${prescriptionId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${prescriptionId}/post`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/unpost ───────────────────────────────────────────────────────────

describe("PUT /api/v1/prescriptions/:id/unpost", () => {
  let adminToken, vetToken;
  let fixtures, prescriptionId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("unpost.rx.admin@example.com", "admin"),
      seedAndAuth("unpost.rx.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { patientId, locationId } = fixtures;
    const res = await createPrescription(adminToken, {
      ...validPrescription(patientId, locationId),
      unit_price: 45,
    });
    prescriptionId = res.body._id;
    await request(app)
      .put(`${BASE}/${prescriptionId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("admin can unpost a prescription", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/unpost`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.is_posted).toBe(false);
  });

  it("non-admin gets 403", async () => {
    const res = await request(app)
      .put(`${BASE}/${prescriptionId}/unpost`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${prescriptionId}/unpost`);
    expect(res.status).toBe(401);
  });
});
