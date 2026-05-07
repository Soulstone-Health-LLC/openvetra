import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/diagnoses";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";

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
      first_name: "Diag",
      last_name: "Owner",
      email: "diag.owner@test.com",
      phone: "5550002001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Diag Pet",
      species: "canine",
      primary_client_id: clientRes.body._id,
    });

  return {
    clientId: clientRes.body._id,
    patientId: patientRes.body._id,
  };
};

const validDiagnosis = (patientId) => ({
  patient_id: patientId,
  description: "Canine parvovirus infection",
  diagnosed_at: "2026-06-01T08:00:00.000Z",
});

const createDiagnosis = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create diagnosis ────────────────────────────────────────────────

describe("POST /api/v1/diagnoses/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.dx.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.dx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.dx.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.dx.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("create.dx.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates a diagnosis for admin", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(adminToken, validDiagnosis(patientId));

    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.description).toBe("Canine parvovirus infection");
    expect(res.body.status).toBe("working");
  });

  it("returns 201 for veterinarian", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(vetToken, validDiagnosis(patientId));
    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(adminToken, {
      ...validDiagnosis(patientId),
      code: "ICD-10:A26.0",
      nature: "acute",
      status: "confirmed",
      notes: "Confirmed via PCR",
    });

    expect(res.status).toBe(201);
    expect(res.body.code).toBe("ICD-10:A26.0");
    expect(res.body.nature).toBe("acute");
    expect(res.body.status).toBe("confirmed");
    expect(res.body.notes).toBe("Confirmed via PCR");
  });

  it("accepts all valid nature values", async () => {
    const { patientId } = fixtures;
    const natures = ["acute", "chronic", "self-limiting"];

    for (const [i, nature] of natures.entries()) {
      const res = await createDiagnosis(adminToken, {
        ...validDiagnosis(patientId),
        description: `Diagnosis nature ${i}`,
        nature,
      });
      expect(res.status).toBe(201);
    }
  });

  it("accepts all valid status values", async () => {
    const { patientId } = fixtures;
    const statuses = ["working", "confirmed", "resolved", "in error"];

    for (const [i, status] of statuses.entries()) {
      const res = await createDiagnosis(adminToken, {
        ...validDiagnosis(patientId),
        description: `Diagnosis status ${i}`,
        status,
      });
      expect(res.status).toBe(201);
    }
  });

  it("returns 400 if patient_id is missing", async () => {
    const { patient_id: _omit, ...data } = validDiagnosis("ignored");
    const res = await createDiagnosis(adminToken, data);
    expect(res.status).toBe(400);
  });

  it("returns 400 if description is missing", async () => {
    const { patientId } = fixtures;
    const { description: _omit, ...data } = validDiagnosis(patientId);
    const res = await createDiagnosis(adminToken, data);
    expect(res.status).toBe(400);
  });

  it("returns 400 if diagnosed_at is missing", async () => {
    const { patientId } = fixtures;
    const { diagnosed_at: _omit, ...data } = validDiagnosis(patientId);
    const res = await createDiagnosis(adminToken, data);
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid nature value", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(adminToken, {
      ...validDiagnosis(patientId),
      nature: "unknown",
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid status value", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(adminToken, {
      ...validDiagnosis(patientId),
      status: "archived",
    });
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const { patientId } = fixtures;
    const res = await request(app).post(BASE).send(validDiagnosis(patientId));
    expect(res.status).toBe(401);
  });

  it("returns 403 for vet tech", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(vetTechToken, validDiagnosis(patientId));
    expect(res.status).toBe(403);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(
      receptionistToken,
      validDiagnosis(patientId),
    );
    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { patientId } = fixtures;
    const res = await createDiagnosis(petOwnerToken, validDiagnosis(patientId));
    expect(res.status).toBe(403);
  });
});

// ─── GET / — list diagnoses ───────────────────────────────────────────────────

describe("GET /api/v1/diagnoses/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.dx.admin@example.com", "admin");
    vetToken = await seedAndAuth("list.dx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("list.dx.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.dx.rec@example.com",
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

  it("includes a newly created diagnosis", async () => {
    const { patientId } = fixtures;
    await createDiagnosis(adminToken, validDiagnosis(patientId));

    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].description).toBe("Canine parvovirus infection");
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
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
});

// ─── GET /:id — get diagnosis by ID ──────────────────────────────────────────

describe("GET /api/v1/diagnoses/:id", () => {
  let adminToken;
  let vetTechToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("get.dx.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("get.dx.vt@example.com", "vet tech");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 200 and the correct diagnosis", async () => {
    const { patientId } = fixtures;
    const created = await createDiagnosis(
      adminToken,
      validDiagnosis(patientId),
    );

    const res = await request(app)
      .get(`${BASE}/${created.body._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(created.body._id);
    expect(res.body.description).toBe("Canine parvovirus infection");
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

  it("returns 403 for vet tech", async () => {
    const { patientId } = fixtures;
    const created = await createDiagnosis(
      adminToken,
      validDiagnosis(patientId),
    );

    const res = await request(app)
      .get(`${BASE}/${created.body._id}`)
      .set("Authorization", `Bearer ${vetTechToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── PUT /:id — update diagnosis ─────────────────────────────────────────────

describe("PUT /api/v1/diagnoses/:id", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let fixtures;
  let diagnosisId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("update.dx.admin@example.com", "admin");
    vetToken = await seedAndAuth("update.dx.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("update.dx.vt@example.com", "vet tech");
    fixtures = await seedFixtures(adminToken);

    const created = await createDiagnosis(
      adminToken,
      validDiagnosis(fixtures.patientId),
    );
    diagnosisId = created.body._id;
  });

  it("returns 200 and updates description", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Updated diagnosis description" });

    expect(res.status).toBe(200);
    expect(res.body.description).toBe("Updated diagnosis description");
  });

  it("updates code and nature", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: "VeNom:12345", nature: "chronic" });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe("VeNom:12345");
    expect(res.body.nature).toBe("chronic");
  });

  it("sets resolved_at automatically when status changes to resolved", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "resolved" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("resolved");
    expect(res.body.resolved_at).toBeTruthy();
  });

  it("clears resolved_at when status changes away from resolved", async () => {
    // First resolve it
    await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "resolved" });

    // Then move to in error
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in error");
    expect(res.body.resolved_at).toBeFalsy();
  });

  it("can update status to in error directly", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in error");
  });

  it("does not change patient_id via update", async () => {
    const original = (
      await request(app)
        .get(`${BASE}/${diagnosisId}`)
        .set("Authorization", `Bearer ${adminToken}`)
    ).body.patient_id;

    await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ patient_id: "000000000000000000000000" });

    const res = await request(app)
      .get(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.patient_id).toBe(original);
  });

  it("returns 400 for invalid status value", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "cancelled" });

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid nature value", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ nature: "temporary" });

    expect(res.status).toBe(400);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ notes: "Follow up scheduled" });

    expect(res.status).toBe(200);
  });

  it("returns 404 for non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Ghost" });

    expect(res.status).toBe(404);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .send({ description: "Unauthorized" });
    expect(res.status).toBe(401);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${diagnosisId}`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ notes: "Attempted edit" });
    expect(res.status).toBe(403);
  });
});

// ─── GET /patient/:patientId — diagnoses by patient ──────────────────────────

describe("GET /api/v1/diagnoses/patient/:patientId", () => {
  let adminToken;
  let vetTechToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.dx.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("bypatient.dx.vt@example.com", "vet tech");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 200 and diagnoses for the given patient", async () => {
    const { patientId } = fixtures;
    await createDiagnosis(adminToken, validDiagnosis(patientId));
    await createDiagnosis(adminToken, {
      ...validDiagnosis(patientId),
      description: "Secondary infection",
    });

    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body.every((d) => d.patient_id === patientId)).toBe(true);
  });

  it("returns 200 and empty array for patient with no diagnoses", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 401 if unauthenticated", async () => {
    const { patientId } = fixtures;
    const res = await request(app).get(`${BASE}/patient/${patientId}`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for vet tech", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${vetTechToken}`);
    expect(res.status).toBe(403);
  });
});
