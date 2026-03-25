import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/allocations";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const LOCATIONS = "/api/v1/locations";
const PAYMENTS = "/api/v1/payments";
const SERVICES = "/api/v1/services";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const seedRoles = async () => {
  const [adminToken, superUserToken, receptionistToken, vetToken] =
    await Promise.all([
      seedAndAuth("alloc.admin@test.com", "admin"),
      seedAndAuth("alloc.super@test.com", "super user"),
      seedAndAuth("alloc.rec@test.com", "receptionist"),
      seedAndAuth("alloc.vet@test.com", "veterinarian"),
    ]);
  return { adminToken, superUserToken, receptionistToken, vetToken };
};

const seedFixtures = async (adminToken) => {
  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Alloc Clinic",
      address_line1: "5 Ledger Lane",
      city: "Accountsville",
      state: "CA",
      zip_code: "90210",
    });
  const locationId = locationRes.body._id;

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ first_name: "Alloc", last_name: "Client" });
  const clientId = clientRes.body._id;

  const clientRes2 = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ first_name: "Other", last_name: "Client" });
  const clientId2 = clientRes2.body._id;

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: "Ledger", species: "canine", primary_client_id: clientId });
  const patientId = patientRes.body._id;

  // Payment for client 1
  const paymentRes = await request(app)
    .post(PAYMENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      client_id: clientId,
      location_id: locationId,
      amount: 200,
      payment_method: "cash",
      payment_date: new Date().toISOString(),
    });
  const paymentId = paymentRes.body._id;

  // Voided payment for client 1
  const voidedPayRes = await request(app)
    .post(PAYMENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      client_id: clientId,
      location_id: locationId,
      amount: 50,
      payment_method: "check",
      payment_date: new Date().toISOString(),
    });
  const voidedPaymentId = voidedPayRes.body._id;
  await request(app)
    .put(`${PAYMENTS}/${voidedPaymentId}/void`)
    .set("Authorization", `Bearer ${adminToken}`);

  // Payment for client 2
  const payment2Res = await request(app)
    .post(PAYMENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      client_id: clientId2,
      location_id: locationId,
      amount: 300,
      payment_method: "cash",
      payment_date: new Date().toISOString(),
    });
  const paymentId2 = payment2Res.body._id;

  // Service item for client 1
  const serviceRes = await request(app)
    .post(SERVICES)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      client_id: clientId,
      patient_id: patientId,
      location_id: locationId,
      service_name: "Office Visit",
      unit_price: 75,
    });
  const serviceItemId = serviceRes.body._id;

  // Service item for client 2
  const serviceRes2 = await request(app)
    .post(SERVICES)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      client_id: clientId2,
      patient_id: patientId,
      location_id: locationId,
      service_name: "Exam",
      unit_price: 100,
    });
  const serviceItemId2 = serviceRes2.body._id;

  return {
    locationId,
    clientId,
    clientId2,
    patientId,
    paymentId,
    voidedPaymentId,
    paymentId2,
    serviceItemId,
    serviceItemId2,
  };
};

const allocationPayload = (paymentId, serviceItemId, overrides = {}) => ({
  payment_id: paymentId,
  service_item_id: serviceItemId,
  amount: 50,
  ...overrides,
});

const createAlloc = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST /api/v1/allocations ─────────────────────────────────────────────────

describe("POST /api/v1/allocations", () => {
  let adminToken, superUserToken, receptionistToken, vetToken;
  let paymentId, voidedPaymentId, serviceItemId, serviceItemId2, paymentId2;

  beforeEach(async () => {
    ({ adminToken, superUserToken, receptionistToken, vetToken } =
      await seedRoles());
    ({ paymentId, voidedPaymentId, serviceItemId, serviceItemId2, paymentId2 } =
      await seedFixtures(adminToken));
  });

  test("admin can create an allocation", async () => {
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId),
    );

    expect(res.status).toBe(201);
    expect(res.body.payment_id).toBe(paymentId);
    expect(res.body.service_item_id).toBe(serviceItemId);
    expect(res.body.amount).toBe(50);
  });

  test("super user can create an allocation", async () => {
    const res = await createAlloc(
      superUserToken,
      allocationPayload(paymentId, serviceItemId),
    );
    expect(res.status).toBe(201);
  });

  test("receptionist can create an allocation", async () => {
    const res = await createAlloc(
      receptionistToken,
      allocationPayload(paymentId, serviceItemId),
    );
    expect(res.status).toBe(201);
  });

  test("veterinarian cannot create an allocation", async () => {
    const res = await createAlloc(
      vetToken,
      allocationPayload(paymentId, serviceItemId),
    );
    expect(res.status).toBe(403);
  });

  test("allocation stores the correct client_id from the payment", async () => {
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId),
    );
    expect(res.status).toBe(201);
    // client_id is denormalized from payment
    expect(res.body.client_id).toBeDefined();
  });

  test("allows a negative amount (reversing entry)", async () => {
    // First create a positive allocation
    await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId, { amount: 50 }),
    );
    // Then create a reversing allocation
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId, {
        amount: -50,
        notes: "reversing entry",
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.amount).toBe(-50);
  });

  test("returns 400 when allocating against a voided payment", async () => {
    const res = await createAlloc(
      adminToken,
      allocationPayload(voidedPaymentId, serviceItemId),
    );
    expect(res.status).toBe(400);
  });

  test("returns 400 when payment and service item belong to different clients", async () => {
    // paymentId belongs to client1, serviceItemId2 belongs to client2
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId2),
    );
    expect(res.status).toBe(400);
  });

  test("returns 404 when payment does not exist", async () => {
    const fakeId = "000000000000000000000001";
    const res = await createAlloc(
      adminToken,
      allocationPayload(fakeId, serviceItemId),
    );
    expect(res.status).toBe(404);
  });

  test("returns 404 when service item does not exist", async () => {
    const fakeId = "000000000000000000000001";
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, fakeId),
    );
    expect(res.status).toBe(404);
  });

  test("returns 400 when required fields are missing", async () => {
    const res = await createAlloc(adminToken, { payment_id: paymentId });
    expect(res.status).toBe(400);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .post(BASE)
      .send(allocationPayload(paymentId, serviceItemId));
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/payment/:paymentId ───────────────────────────────

describe("GET /api/v1/allocations/payment/:paymentId", () => {
  let adminToken, receptionistToken, vetToken;
  let paymentId, serviceItemId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({ paymentId, serviceItemId } = await seedFixtures(adminToken));

    // Seed two allocations for the payment
    await Promise.all([
      createAlloc(
        adminToken,
        allocationPayload(paymentId, serviceItemId, { amount: 30 }),
      ),
      createAlloc(
        adminToken,
        allocationPayload(paymentId, serviceItemId, { amount: 20 }),
      ),
    ]);
  });

  test("admin can list allocations by payment", async () => {
    const res = await request(app)
      .get(`${BASE}/payment/${paymentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    res.body.forEach((a) => expect(a.payment_id).toBe(paymentId));
  });

  test("receptionist can list allocations by payment", async () => {
    const res = await request(app)
      .get(`${BASE}/payment/${paymentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian cannot list allocations by payment", async () => {
    const res = await request(app)
      .get(`${BASE}/payment/${paymentId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  test("returns empty array for payment with no allocations", async () => {
    const fakeId = "000000000000000000000002";
    const res = await request(app)
      .get(`${BASE}/payment/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/payment/${paymentId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/service-item/:serviceItemId ──────────────────────

describe("GET /api/v1/allocations/service-item/:serviceItemId", () => {
  let adminToken, receptionistToken, vetToken;
  let paymentId, serviceItemId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({ paymentId, serviceItemId } = await seedFixtures(adminToken));

    await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId, { amount: 75 }),
    );
  });

  test("admin can list allocations by service item", async () => {
    const res = await request(app)
      .get(`${BASE}/service-item/${serviceItemId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].service_item_id).toBe(serviceItemId);
  });

  test("receptionist can list allocations by service item", async () => {
    const res = await request(app)
      .get(`${BASE}/service-item/${serviceItemId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian cannot list allocations by service item", async () => {
    const res = await request(app)
      .get(`${BASE}/service-item/${serviceItemId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/service-item/${serviceItemId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/client/:clientId ────────────────────────────────

describe("GET /api/v1/allocations/client/:clientId", () => {
  let adminToken, receptionistToken, vetToken;
  let clientId, clientId2, paymentId, paymentId2, serviceItemId, serviceItemId2;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({
      clientId,
      clientId2,
      paymentId,
      paymentId2,
      serviceItemId,
      serviceItemId2,
    } = await seedFixtures(adminToken));

    // 2 allocations for client1, 1 for client2
    await Promise.all([
      createAlloc(
        adminToken,
        allocationPayload(paymentId, serviceItemId, { amount: 40 }),
      ),
      createAlloc(
        adminToken,
        allocationPayload(paymentId, serviceItemId, { amount: 35 }),
      ),
      createAlloc(
        adminToken,
        allocationPayload(paymentId2, serviceItemId2, { amount: 100 }),
      ),
    ]);
  });

  test("admin can list allocations by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    res.body.forEach((a) => expect(a.client_id).toBe(clientId));
  });

  test("second client only sees their own allocations", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId2}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].amount).toBe(100);
  });

  test("receptionist can list allocations by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian cannot list allocations by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/client/${clientId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/:id ─────────────────────────────────────────────

describe("GET /api/v1/allocations/:id", () => {
  let adminToken, receptionistToken, vetToken, allocId;
  let paymentId, serviceItemId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({ paymentId, serviceItemId } = await seedFixtures(adminToken));

    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId),
    );
    allocId = res.body._id;
  });

  test("admin can get an allocation by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(allocId);
  });

  test("receptionist can get an allocation by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian cannot get an allocation by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  test("returns 404 for non-existent allocation", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .get(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/${allocId}`);
    expect(res.status).toBe(401);
  });
});

// ─── DELETE /api/v1/allocations/:id ──────────────────────────────────────────

describe("DELETE /api/v1/allocations/:id", () => {
  let adminToken, superUserToken, receptionistToken, allocId;
  let paymentId, serviceItemId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, receptionistToken } = await seedRoles());
    ({ paymentId, serviceItemId } = await seedFixtures(adminToken));

    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, serviceItemId),
    );
    allocId = res.body._id;
  });

  test("receptionist cannot delete an allocation (managers only)", async () => {
    const res = await request(app)
      .delete(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });

  test("super user can delete an allocation", async () => {
    const res = await request(app)
      .delete(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${superUserToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  test("admin can delete an allocation", async () => {
    const res = await request(app)
      .delete(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  test("deleted allocation returns 404 on subsequent GET", async () => {
    await request(app)
      .delete(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    const res = await request(app)
      .get(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("returns 404 for non-existent allocation", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .delete(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).delete(`${BASE}/${allocId}`);
    expect(res.status).toBe(401);
  });
});
