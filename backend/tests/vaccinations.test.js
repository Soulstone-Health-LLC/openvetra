import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/vaccinations";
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
      first_name: "Vacc",
      last_name: "Owner",
      email: "vacc.owner@test.com",
      phone: "5550002001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Vacc Pet",
      species: "canine",
      primary_client_id: clientRes.body._id,
    });

  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Vacc Clinic",
      address_line1: "1 Vacc St",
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

const validVaccination = (patientId, locationId) => ({
  patient_id: patientId,
  location_id: locationId,
  vaccine_name: "Rabies 1-Year",
  administered_at: "2026-06-15T09:00:00.000Z",
});

const createVaccination = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — record vaccination ──────────────────────────────────────────────

describe("POST /api/v1/vaccinations/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.vac.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.vac.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.vac.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.vac.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("create.vac.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates a vaccination record for admin", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      adminToken,
      validVaccination(patientId, locationId),
    );

    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.location_id).toBe(locationId);
    expect(res.body.vaccine_name).toBe("Rabies 1-Year");
  });

  it("returns 201 for veterinarian", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      vetToken,
      validVaccination(patientId, locationId),
    );

    expect(res.status).toBe(201);
  });

  it("returns 201 for vet tech", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      vetTechToken,
      validVaccination(patientId, locationId),
    );

    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      manufacturer: "Merck",
      lot_number: "LOT123",
      serial_number: "SER456",
      expiration_date: "2027-06-15T00:00:00.000Z",
      due_date: "2027-06-15T00:00:00.000Z",
      notes: "No adverse reaction observed",
    });

    expect(res.status).toBe(201);
    expect(res.body.manufacturer).toBe("Merck");
    expect(res.body.lot_number).toBe("LOT123");
    expect(res.body.serial_number).toBe("SER456");
    expect(res.body.notes).toBe("No adverse reaction observed");
  });

  it("returns 400 if patient_id is missing", async () => {
    const { locationId } = fixtures;
    const { patient_id: _omit, ...data } = validVaccination(
      "ignored",
      locationId,
    );
    const res = await createVaccination(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if location_id is missing", async () => {
    const { patientId } = fixtures;
    const { location_id: _omit, ...data } = validVaccination(
      patientId,
      "ignored",
    );
    const res = await createVaccination(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if vaccine_name is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { vaccine_name: _omit, ...data } = validVaccination(
      patientId,
      locationId,
    );
    const res = await createVaccination(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 400 if administered_at is missing", async () => {
    const { patientId, locationId } = fixtures;
    const { administered_at: _omit, ...data } = validVaccination(
      patientId,
      locationId,
    );
    const res = await createVaccination(adminToken, data);

    expect(res.status).toBe(400);
  });

  it("returns 403 for receptionist", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      receptionistToken,
      validVaccination(patientId, locationId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      petOwnerToken,
      validVaccination(patientId, locationId),
    );

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const { patientId, locationId } = fixtures;
    const res = await request(app)
      .post(BASE)
      .send(validVaccination(patientId, locationId));

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all vaccinations ────────────────────────────────────────────

describe("GET /api/v1/vaccinations/", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.vac.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("list.vac.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.vac.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("list.vac.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      administered_at: "2026-08-01T09:00:00.000Z",
    });
    await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      vaccine_name: "DHPP",
      administered_at: "2026-08-02T09:00:00.000Z",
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

  it("results are sorted by administered_at descending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const dates = res.body.map((v) => new Date(v.administered_at).getTime());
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

// ─── GET /:id — get vaccination by ID ─────────────────────────────────────────

describe("GET /api/v1/vaccinations/:id", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let vaccinationId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.vac.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("getid.vac.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "getid.vac.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      adminToken,
      validVaccination(patientId, locationId),
    );
    vaccinationId = res.body._id;
  });

  it("returns 200 and the record for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(vaccinationId);
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .get(`${BASE}/${vaccinationId}`)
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
      .get(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${vaccinationId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update vaccination ────────────────────────────────────────────

describe("PUT /api/v1/vaccinations/:id", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let vaccinationId;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.vac.admin@example.com", "admin");
    vetToken = await seedAndAuth("put.vac.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("put.vac.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "put.vac.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      adminToken,
      validVaccination(patientId, locationId),
    );
    vaccinationId = res.body._id;
  });

  it("returns 200 and updates fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ lot_number: "NEWLOT", notes: "Updated note" });

    expect(res.status).toBe(200);
    expect(res.body.lot_number).toBe("NEWLOT");
    expect(res.body.notes).toBe("Updated note");
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ due_date: "2027-06-15T00:00:00.000Z" });

    expect(res.status).toBe(200);
    expect(res.body.due_date).toBeTruthy();
  });

  it("returns 200 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${vetTechToken}`)
      .send({ manufacturer: "Zoetis" });

    expect(res.status).toBe(200);
    expect(res.body.manufacturer).toBe("Zoetis");
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "A note" });

    expect(res.status).toBe(200);
    expect(res.body.vaccine_name).toBe("Rabies 1-Year");
  });

  it("clears notes when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "A note" });

    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: null });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBeFalsy();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Test" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ notes: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccinationId}`)
      .send({ notes: "Test" });

    expect(res.status).toBe(401);
  });
});

// ─── DELETE /:id ──────────────────────────────────────────────────────────────

describe("DELETE /api/v1/vaccinations/:id", () => {
  let adminToken;
  let superUserToken;
  let vetToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("del.vac.admin@example.com", "admin");
    superUserToken = await seedAndAuth("del.vac.su@example.com", "super user");
    vetToken = await seedAndAuth("del.vac.vet@example.com", "veterinarian");
    fixtures = await seedFixtures(adminToken);
  });

  const makeVaccination = async () => {
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(
      adminToken,
      validVaccination(patientId, locationId),
    );
    return res.body._id;
  };

  it("returns 200 and deletes for admin", async () => {
    const vaccinationId = await makeVaccination();

    const res = await request(app)
      .delete(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Vaccination record deleted");

    const check = await request(app)
      .get(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(check.status).toBe(404);
  });

  it("returns 200 for super user", async () => {
    const vaccinationId = await makeVaccination();

    const res = await request(app)
      .delete(`${BASE}/${vaccinationId}`)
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
    const vaccinationId = await makeVaccination();

    const res = await request(app)
      .delete(`${BASE}/${vaccinationId}`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const vaccinationId = await makeVaccination();

    const res = await request(app).delete(`${BASE}/${vaccinationId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /patient/:patientId ──────────────────────────────────────────────────

describe("GET /api/v1/vaccinations/patient/:patientId", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.vac.admin@example.com", "admin");
    vetTechToken = await seedAndAuth(
      "bypatient.vac.vt@example.com",
      "vet tech",
    );
    receptionistToken = await seedAndAuth(
      "bypatient.vac.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);

    const { patientId, locationId } = fixtures;
    await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      administered_at: "2026-09-01T09:00:00.000Z",
    });
    await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      vaccine_name: "DHPP",
      administered_at: "2026-09-02T09:00:00.000Z",
    });
  });

  it("returns 200 and vaccinations for that patient for admin", async () => {
    const { patientId } = fixtures;
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    expect(res.body.every((v) => v.patient_id === patientId)).toBe(true);
  });

  it("returns empty array for a patient with no vaccinations", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/000000000000000000000001`)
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

describe("PUT /api/v1/vaccinations/:id/post", () => {
  let adminToken, vetToken;
  let fixtures, vaccId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("post.vacc.admin@example.com", "admin"),
      seedAndAuth("post.vacc.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      unit_price: 30,
    });
    vaccId = res.body._id;
  });

  it("admin can post a vaccination", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(201);
    expect(res.body.charge.status).toBe("posted");
  });

  it("veterinarian can post a vaccination", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccId}/post`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(201);
  });

  it("returns 409 when already posted", async () => {
    await request(app)
      .put(`${BASE}/${vaccId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    const res = await request(app)
      .put(`${BASE}/${vaccId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
  });

  it("returns 400 when status is in error", async () => {
    await request(app)
      .put(`${BASE}/${vaccId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });
    const res = await request(app)
      .put(`${BASE}/${vaccId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${vaccId}/post`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/unpost ───────────────────────────────────────────────────────────

describe("PUT /api/v1/vaccinations/:id/unpost", () => {
  let adminToken, vetToken;
  let fixtures, vaccId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("unpost.vacc.admin@example.com", "admin"),
      seedAndAuth("unpost.vacc.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { patientId, locationId } = fixtures;
    const res = await createVaccination(adminToken, {
      ...validVaccination(patientId, locationId),
      unit_price: 30,
    });
    vaccId = res.body._id;
    await request(app)
      .put(`${BASE}/${vaccId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("admin can unpost a vaccination", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccId}/unpost`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.is_posted).toBe(false);
  });

  it("non-admin gets 403", async () => {
    const res = await request(app)
      .put(`${BASE}/${vaccId}/unpost`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${vaccId}/unpost`);
    expect(res.status).toBe(401);
  });
});
