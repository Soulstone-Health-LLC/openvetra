import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/services";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const LOCATIONS = "/api/v1/locations";
const VISITS = "/api/v1/visits";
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
  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Service Clinic",
      address_line1: "1 Main St",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
    });

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Service",
      last_name: "Owner",
      email: "service.owner@test.com",
      phone: "5550001001",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Service Pet",
      species: "feline",
      primary_client_id: clientRes.body._id,
    });

  return {
    locationId: locationRes.body._id,
    clientId: clientRes.body._id,
    patientId: patientRes.body._id,
  };
};

const seedVisit = async (adminToken, patientId, locationId, clientId) => {
  const profileRes = await request(app)
    .get(`${USERS}/profile`)
    .set("Authorization", `Bearer ${adminToken}`);
  const providerId = profileRes.body._id;

  const apptRes = await request(app)
    .post(APPOINTMENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      patient_id: patientId,
      client_id: clientId,
      location_id: locationId,
      provider_id: providerId,
      scheduled_at: new Date().toISOString(),
    });
  const appointmentId = apptRes.body._id;
  const res = await request(app)
    .post(VISITS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      patient_id: patientId,
      location_id: locationId,
      appointment_id: appointmentId,
      visit_date: new Date().toISOString(),
    });
  return res.body._id;
};

const validItem = (clientId, patientId, locationId) => ({
  client_id: clientId,
  patient_id: patientId,
  location_id: locationId,
  service_name: "Office Visit",
  unit_price: 75,
});

const createItem = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create service item ─────────────────────────────────────────────

describe("POST /api/v1/services/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let petOwnerToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.si.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.si.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.si.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.si.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("create.si.po@example.com", "pet owner");
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 201 and creates a service item for admin", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );

    expect(res.status).toBe(201);
    expect(res.body.client_id).toBe(clientId);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.service_name).toBe("Office Visit");
    expect(res.body.unit_price).toBe(75);
    expect(res.body.quantity).toBe(1);
    expect(res.body.status).toBe("recorded");
  });

  it("returns 201 for veterinarian", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      vetToken,
      validItem(clientId, patientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  it("returns 201 for vet tech", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      vetTechToken,
      validItem(clientId, patientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  it("computes tax_amount and total_amount when is_taxable is true", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      quantity: 2,
      unit_price: 100,
      is_taxable: true,
      tax_rate: 10,
    });

    expect(res.status).toBe(201);
    expect(res.body.tax_amount).toBeCloseTo(20); // 2 × 100 × 0.10
    expect(res.body.total_amount).toBeCloseTo(220); // 200 + 20
  });

  it("sets tax_amount to 0 when is_taxable is false", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      quantity: 2,
      unit_price: 50,
      is_taxable: false,
      tax_rate: 10,
    });

    expect(res.status).toBe(201);
    expect(res.body.tax_amount).toBe(0);
    expect(res.body.total_amount).toBeCloseTo(100); // 2 × 50
  });

  it("accepts optional visit_id and notes", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const visitId = await seedVisit(
      adminToken,
      patientId,
      locationId,
      clientId,
    );
    const res = await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      visit_id: visitId,
      notes: "Routine checkup charge",
    });

    expect(res.status).toBe(201);
    expect(res.body.visit_id).toBe(visitId);
    expect(res.body.notes).toBe("Routine checkup charge");
  });

  it("returns 400 when service_name is missing", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { service_name, ...body } = validItem(
      clientId,
      patientId,
      locationId,
    );
    const res = await createItem(adminToken, body);
    expect(res.status).toBe(400);
  });

  it("returns 400 when unit_price is missing", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { unit_price, ...body } = validItem(clientId, patientId, locationId);
    const res = await createItem(adminToken, body);
    expect(res.status).toBe(400);
  });

  it("returns 400 when client_id is missing", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { client_id, ...body } = validItem(clientId, patientId, locationId);
    const res = await createItem(adminToken, body);
    expect(res.status).toBe(400);
  });

  it("returns 400 when patient_id is missing", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { patient_id, ...body } = validItem(clientId, patientId, locationId);
    const res = await createItem(adminToken, body);
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid status", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      status: "cancelled",
    });
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await request(app)
      .post(BASE)
      .send(validItem(clientId, patientId, locationId));
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      receptionistToken,
      validItem(clientId, patientId, locationId),
    );
    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      petOwnerToken,
      validItem(clientId, patientId, locationId),
    );
    expect(res.status).toBe(403);
  });
});

// ─── GET / — list service items ───────────────────────────────────────────────

describe("GET /api/v1/services/", () => {
  let adminToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.si.admin@example.com", "admin");
    vetTechToken = await seedAndAuth("list.si.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    await createItem(adminToken, validItem(clientId, patientId, locationId));
  });

  it("returns 200 and an array for admin", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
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

// ─── GET /:id — get service item by ID ────────────────────────────────────────

describe("GET /api/v1/services/:id", () => {
  let adminToken;
  let receptionistToken;
  let fixtures;
  let itemId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.si.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "getid.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    itemId = res.body._id;
  });

  it("returns 200 and the service item", async () => {
    const res = await request(app)
      .get(`${BASE}/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(itemId);
    expect(res.body.service_name).toBe("Office Visit");
  });

  it("returns 404 for non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(`${BASE}/${itemId}`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/${itemId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── PUT /:id — update service item ───────────────────────────────────────────

describe("PUT /api/v1/services/:id", () => {
  let adminToken;
  let receptionistToken;
  let fixtures;
  let itemId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("update.si.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "update.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      quantity: 1,
      unit_price: 50,
    });
    itemId = res.body._id;
  });

  it("returns 200 and updates fields", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ service_name: "Updated Service", quantity: 3 });

    expect(res.status).toBe(200);
    expect(res.body.service_name).toBe("Updated Service");
    expect(res.body.quantity).toBe(3);
  });

  it("recomputes totals after update", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ quantity: 2, unit_price: 100, is_taxable: true, tax_rate: 5 });

    expect(res.status).toBe(200);
    expect(res.body.tax_amount).toBeCloseTo(10); // 2 × 100 × 0.05
    expect(res.body.total_amount).toBeCloseTo(210); // 200 + 10
  });

  it("returns 404 for non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ service_name: "X" });
    expect(res.status).toBe(404);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}`)
      .send({ service_name: "X" });
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ service_name: "X" });
    expect(res.status).toBe(403);
  });
});

// ─── DELETE /:id — delete service item ────────────────────────────────────────

describe("DELETE /api/v1/services/:id", () => {
  let adminToken;
  let superUserToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("delete.si.admin@example.com", "admin");
    superUserToken = await seedAndAuth(
      "delete.si.su@example.com",
      "super user",
    );
    vetToken = await seedAndAuth("delete.si.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("delete.si.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "delete.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
  });

  it("returns 200 and deletes for admin", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { body } = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    const res = await request(app)
      .delete(`${BASE}/${body._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Service item deleted");
  });

  it("returns 200 and deletes for super user", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { body } = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    const res = await request(app)
      .delete(`${BASE}/${body._id}`)
      .set("Authorization", `Bearer ${superUserToken}`);
    expect(res.status).toBe(200);
  });

  it("returns 403 for veterinarian", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { body } = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    const res = await request(app)
      .delete(`${BASE}/${body._id}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 403 for vet tech", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { body } = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    const res = await request(app)
      .delete(`${BASE}/${body._id}`)
      .set("Authorization", `Bearer ${vetTechToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 403 for receptionist", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { body } = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    const res = await request(app)
      .delete(`${BASE}/${body._id}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 401 if unauthenticated", async () => {
    const { clientId, patientId, locationId } = fixtures;
    const { body } = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    const res = await request(app).delete(`${BASE}/${body._id}`);
    expect(res.status).toBe(401);
  });

  it("returns 404 for non-existent ID", async () => {
    const res = await request(app)
      .delete(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});

// ─── GET /client/:clientId ────────────────────────────────────────────────────

describe("GET /api/v1/services/client/:clientId", () => {
  let adminToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("byclient.si.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "byclient.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    await createItem(adminToken, validItem(clientId, patientId, locationId));
    await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      service_name: "Second Charge",
    });
  });

  it("returns 200 and items for the client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${fixtures.clientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    expect(res.body.every((i) => i.client_id === fixtures.clientId)).toBe(true);
  });

  it("returns 200 and empty array for unknown client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(`${BASE}/client/${fixtures.clientId}`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${fixtures.clientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── GET /patient/:patientId ──────────────────────────────────────────────────

describe("GET /api/v1/services/patient/:patientId", () => {
  let adminToken;
  let receptionistToken;
  let fixtures;

  beforeEach(async () => {
    adminToken = await seedAndAuth("bypatient.si.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "bypatient.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    await createItem(adminToken, validItem(clientId, patientId, locationId));
  });

  it("returns 200 and items for the patient", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/${fixtures.patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body.every((i) => i.patient_id === fixtures.patientId)).toBe(
      true,
    );
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(`${BASE}/patient/${fixtures.patientId}`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/${fixtures.patientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── GET /visit/:visitId ──────────────────────────────────────────────────────

describe("GET /api/v1/services/visit/:visitId", () => {
  let adminToken;
  let receptionistToken;
  let fixtures;
  let visitId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("byvisit.si.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "byvisit.si.rec@example.com",
      "receptionist",
    );
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    visitId = await seedVisit(adminToken, patientId, locationId, clientId);
    await createItem(adminToken, {
      ...validItem(clientId, patientId, locationId),
      visit_id: visitId,
    });
  });

  it("returns 200 and items for the visit", async () => {
    const res = await request(app)
      .get(`${BASE}/visit/${visitId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body.every((i) => i.visit_id === visitId)).toBe(true);
  });

  it("returns 200 and empty array for unknown visit", async () => {
    const res = await request(app)
      .get(`${BASE}/visit/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).get(`${BASE}/visit/${visitId}`);
    expect(res.status).toBe(401);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/visit/${visitId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── PUT /:id/post ─────────────────────────────────────────────────────────────

describe("PUT /api/v1/services/:id/post", () => {
  let adminToken, vetToken, officeStaffToken;
  let fixtures, itemId;

  beforeEach(async () => {
    [adminToken, vetToken, officeStaffToken] = await Promise.all([
      seedAndAuth("post.si.admin@example.com", "admin"),
      seedAndAuth("post.si.vet@example.com", "veterinarian"),
      seedAndAuth("post.si.staff@example.com", "office staff"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    itemId = res.body._id;
  });

  it("admin can post a service item", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("charge");
    expect(res.body.charge.status).toBe("posted");
  });

  it("veterinarian can post a service item", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(201);
  });

  it("office staff can post a service item", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${officeStaffToken}`);
    expect(res.status).toBe(201);
  });

  it("returns 409 when already posted", async () => {
    await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    const res = await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
  });

  it("returns 400 when status is in error", async () => {
    await request(app)
      .put(`${BASE}/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "in error" });
    const res = await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${itemId}/post`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/unpost ───────────────────────────────────────────────────────────

describe("PUT /api/v1/services/:id/unpost", () => {
  let adminToken, vetToken;
  let fixtures, itemId;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("unpost.si.admin@example.com", "admin"),
      seedAndAuth("unpost.si.vet@example.com", "veterinarian"),
    ]);
    fixtures = await seedFixtures(adminToken);
    const { clientId, patientId, locationId } = fixtures;
    const res = await createItem(
      adminToken,
      validItem(clientId, patientId, locationId),
    );
    itemId = res.body._id;
    await request(app)
      .put(`${BASE}/${itemId}/post`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("admin can unpost a service item", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}/unpost`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.is_posted).toBe(false);
  });

  it("non-admin gets 403", async () => {
    const res = await request(app)
      .put(`${BASE}/${itemId}/unpost`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 401 if unauthenticated", async () => {
    const res = await request(app).put(`${BASE}/${itemId}/unpost`);
    expect(res.status).toBe(401);
  });
});
