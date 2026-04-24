import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/lab-results";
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
  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Lab Clinic",
      address_line1: "1 Lab St",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
    });

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Lab",
      last_name: "Owner",
      email: "lab.owner@test.com",
      phone: "5550004001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Lab Pet",
      species: "canine",
      primary_client_id: clientRes.body._id,
    });

  return {
    locationId: locationRes.body._id,
    clientId: clientRes.body._id,
    patientId: patientRes.body._id,
  };
};

const validLabResult = (patientId, locationId) => ({
  patient_id: patientId,
  location_id: locationId,
  test_name: "CBC",
  result_value: "4.5 million/µL",
});

const createLabResult = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create lab result ───────────────────────────────────────────────

describe("POST /api/v1/lab-results/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.lr.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.lr.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.lr.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.lr.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("create.lr.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates a lab result for admin", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(
      adminToken,
      validLabResult(patientId, locationId),
    );

    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.test_name).toBe("CBC");
    expect(res.body.result_value).toBe("4.5 million/µL");
    expect(res.body.status).toBe("pending");
  });

  it("returns 201 for veterinarian", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(
      vetToken,
      validLabResult(patientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  it("returns 201 for vet tech", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(
      vetTechToken,
      validLabResult(patientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(adminToken, {
      ...validLabResult(patientId, locationId),
      unit: "g/dL",
      reference_range: "3.8–5.4 g/dL",
      status: "final",
      collected_at: "2026-03-01T08:00:00.000Z",
      resulted_at: "2026-03-01T18:00:00.000Z",
      notes: "Within normal limits",
    });

    expect(res.status).toBe(201);
    expect(res.body.unit).toBe("g/dL");
    expect(res.body.reference_range).toBe("3.8–5.4 g/dL");
    expect(res.body.status).toBe("final");
    expect(res.body.notes).toBe("Within normal limits");
  });

  it("accepts all valid status values", async () => {
    const { patientId, locationId } = fixtures;
    const statuses = ["pending", "final", "corrected", "in error"];

    for (const [i, status] of statuses.entries()) {
      const res = await createLabResult(adminToken, {
        ...validLabResult(patientId, locationId),
        test_name: `Test status ${i}`,
        status,
      });
      expect(res.status).toBe(201);
    }
  });

  it("returns 400 if patient_id is missing", async () => {
    const { locationId } = fixtures;
    const { patient_id: _omit, ...data } = validLabResult(
      "ignored",
      locationId,
    );
    const res = await createLabResult(adminToken, data);
    expect(res.status).toBe(400);
  });

  it("returns 400 if location_id is missing", async () => {
    const { patientId } = fixtures;
    const { location_id: _omit, ...data } = validLabResult(
      patientId,
      "ignored",
    );
    const res = await createLabResult(adminToken, data);
    expect(res.status).toBe(400);
  });

  it("returns 400 if test_name is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { test_name: _omit, ...data } = validLabResult(patientId, locationId);
    const res = await createLabResult(adminToken, data);
    expect(res.status).toBe(400);
  });

  it("returns 201 when result_value is omitted", async () => {
    const { patientId, locationId } = fixtures;
    const { result_value: _omit, ...data } = validLabResult(
      patientId,
      locationId,
    );
    const res = await createLabResult(adminToken, data);
    expect(res.status).toBe(201);
    expect(res.body.result_value).toBeUndefined();
    expect(res.body.status).toBe("pending");
  });

  it("returns 400 for invalid status value", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(adminToken, {
      ...validLabResult(patientId, locationId),
      status: "archived",
    });
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const { patientId, locationId } = fixtures;
    const res = await request(app)
      .post(BASE)
      .send(validLabResult(patientId, locationId));
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(
      receptionistToken,
      validLabResult(patientId, locationId),
    );
    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(
      petOwnerToken,
      validLabResult(patientId, locationId),
    );
    expect(res.status).toBe(403);
  });
});

// ─── GET / — list lab results ─────────────────────────────────────────────────

describe("GET /api/v1/lab-results/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.lr.admin@example.com", "admin");
    vetToken = await seedAndAuth("list.lr.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("list.lr.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.lr.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 200 and an array for admin", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("includes a newly created lab result", async () => {
    const { patientId, locationId } = fixtures;
    await createLabResult(adminToken, validLabResult(patientId, locationId));

    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].test_name).toBe("CBC");
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetTechToken}`);
    expect(res.status).toBe(200);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── GET /:id — get lab result by ID ──────────────────────────────────────────

describe("GET /api/v1/lab-results/:id", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("get.lr.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("get.lr.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "get.lr.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 200 and the correct lab result", async () => {
    const { patientId, locationId } = fixtures;
    const created = await createLabResult(
      adminToken,
      validLabResult(patientId, locationId),
    );

    const res = await request(app)
      .get(`${BASE}/${created.body._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(created.body._id);
    expect(res.body.test_name).toBe("CBC");
  });

  it("returns 200 for vet tech", async () => {
    const { patientId, locationId } = fixtures;
    const created = await createLabResult(
      adminToken,
      validLabResult(patientId, locationId),
    );

    const res = await request(app)
      .get(`${BASE}/${created.body._id}`)
      .set("Authorization", `Bearer ${vetTechToken}`);
    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(`${BASE}/000000000000000000000000`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId, locationId } = fixtures;
    const created = await createLabResult(
      adminToken,
      validLabResult(patientId, locationId),
    );

    const res = await request(app)
      .get(`${BASE}/${created.body._id}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── PUT /:id — update lab result ─────────────────────────────────────────────

describe("PUT /api/v1/lab-results/:id", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;
  let labResultId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("update.lr.admin@example.com", "admin");
    vetToken = await seedAndAuth("update.lr.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("update.lr.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "update.lr.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const created = await createLabResult(
      adminToken,
      validLabResult(fixtures.patientId, fixtures.locationId),
    );
    labResultId = created.body._id;
  });

  it("returns 200 and updates result_value", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ result_value: "5.2 million/µL" });

    expect(res.status).toBe(200);
    expect(res.body.result_value).toBe("5.2 million/µL");
  });

  it("updates test_name and unit", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ test_name: "Chemistry Panel", unit: "mg/dL" });

    expect(res.status).toBe(200);
    expect(res.body.test_name).toBe("Chemistry Panel");
    expect(res.body.unit).toBe("mg/dL");
  });

  it("updates status to final", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "final" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("final");
  });

  it("updates status to corrected", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "corrected" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("corrected");
  });

  it("updates status to in error", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in error");
  });

  it("does not change patient_id via update", async () => {
    const original = (
      await request(app)
        .get(`${BASE}/${labResultId}`)
        .set("Authorization", `Bearer ${adminToken}`)
    ).body.patient_id;

    await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ patient_id: "000000000000000000000000" });

    const res = await request(app)
      .get(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.patient_id).toBe(original);
  });

  it("returns 400 for invalid status value", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "approved" });

    expect(res.status).toBe(400);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ notes: "Recheck in 2 weeks" });

    expect(res.status).toBe(200);
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ notes: "Sample quality acceptable" });

    expect(res.status).toBe(200);
  });

  it("returns 404 for non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ result_value: "Ghost" });

    expect(res.status).toBe(404);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .send({ result_value: "Unauthorized" });
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ notes: "Attempted edit" });
    expect(res.status).toBe(403);
  });
});

// ─── GET /patient/:patientId — lab results by patient ─────────────────────────

describe("GET /api/v1/lab-results/patient/:patientId", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.lr.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("bypatient.lr.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "bypatient.lr.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 200 and lab results for the given patient", async () => {
    const { patientId, locationId } = fixtures;
    await createLabResult(adminToken, validLabResult(patientId, locationId));
    await createLabResult(adminToken, {
      ...validLabResult(patientId, locationId),
      test_name: "Urinalysis",
      result_value: "Clear",
    });

    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body.every((r) => r.patient_id === patientId)).toBe(true);
  });

  it("returns 200 and empty array for patient with no lab results", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 200 for vet tech", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${vetTechToken}`);
    expect(res.status).toBe(200);
  });

  it("returns 401 if unauthenticated", async () => {
    const { patientId } = fixtures;
    const res = await request(app).get(`${BASE}/patient/${patientId}`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── PUT /:id/post ─────────────────────────────────────────────────────────────

describe("PUT /api/v1/lab-results/:id/post", () => {
  let adminToken, vetToken;
  let fixtures, labResultId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("post.lab.admin@example.com", "admin"),
      seedAndAuth("post.lab.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(adminToken, {
      ...validLabResult(patientId, locationId),
      unit_price: 60,
    });
    labResultId = res.body._id;
  });

  it("admin can post a lab result", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(201);
    expect(res.body.charge.status).toBe("posted");
  });

  it("veterinarian can post a lab result", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}/post`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(201);
  });

  it("returns 409 when already posted", async () => {
    await request(app)
      .put(`${BASE}/${labResultId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    const res = await request(app)
      .put(`${BASE}/${labResultId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
  });

  it("returns 400 when status is in error", async () => {
    await request(app)
      .put(`${BASE}/${labResultId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });
    const res = await request(app)
      .put(`${BASE}/${labResultId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${labResultId}/post`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/unpost ───────────────────────────────────────────────────────────

describe("PUT /api/v1/lab-results/:id/unpost", () => {
  let adminToken, vetToken;
  let fixtures, labResultId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("unpost.lab.admin@example.com", "admin"),
      seedAndAuth("unpost.lab.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { patientId, locationId } = fixtures;
    const res = await createLabResult(adminToken, {
      ...validLabResult(patientId, locationId),
      unit_price: 60,
    });
    labResultId = res.body._id;
    await request(app)
      .put(`${BASE}/${labResultId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("admin can unpost a lab result", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}/unpost`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.is_posted).toBe(false);
  });

  it("non-admin gets 403", async () => {
    const res = await request(app)
      .put(`${BASE}/${labResultId}/unpost`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${labResultId}/unpost`);
    expect(res.status).toBe(401);
  });
});
