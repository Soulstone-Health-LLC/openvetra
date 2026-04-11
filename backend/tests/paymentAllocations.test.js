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

// ─── HELPERS ──────────────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const seedRoles = async () => {
  const [adminToken, vetTechToken, officeStaffToken, vetToken] =
    await Promise.all([
      seedAndAuth("alloc.admin@test.com", "admin"),
      seedAndAuth("alloc.tech@test.com", "vet tech"),
      seedAndAuth("alloc.staff@test.com", "office staff"),
      seedAndAuth("alloc.vet@test.com", "veterinarian"),
    ]);
  return { adminToken, vetTechToken, officeStaffToken, vetToken };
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
    .send({
      first_name: "Alloc",
      last_name: "Client",
      email: "alloc.client@test.com",
      phone: "5550006001",
    });
  const clientId = clientRes.body._id;

  const clientRes2 = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Other",
      last_name: "Client",
      email: "other.client@test.com",
      phone: "5550006002",
    });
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

  // Service item for client 1 → post it to create a Charge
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

  const postRes1 = await request(app)
    .put(`${SERVICES}/${serviceItemId}/post`)
    .set("Authorization", `Bearer ${adminToken}`);
  const chargeId = postRes1.body.charge._id;

  // Service item for client 2 → post it to create a Charge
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

  const postRes2 = await request(app)
    .put(`${SERVICES}/${serviceItemId2}/post`)
    .set("Authorization", `Bearer ${adminToken}`);
  const chargeId2 = postRes2.body.charge._id;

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
    chargeId,
    chargeId2,
  };
};

const allocationPayload = (paymentId, chargeId, overrides = {}) => ({
  payment_id: paymentId,
  charge_id: chargeId,
  amount: 50,
  ...overrides,
});

const createAlloc = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST /api/v1/allocations ──────────────────────────────────────────────────────

describe("POST /api/v1/allocations", () => {
  let adminToken, vetToken, vetTechToken, officeStaffToken;
  let paymentId, voidedPaymentId, chargeId, chargeId2, paymentId2;

  beforeEach(async () => {
    ({ adminToken, vetToken, vetTechToken, officeStaffToken } =
      await seedRoles());
    ({ paymentId, voidedPaymentId, chargeId, chargeId2, paymentId2 } =
      await seedFixtures(adminToken));
  });

  test("admin can create an allocation", async () => {
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId),
    );
    expect(res.status).toBe(201);
    expect(res.body.payment_id).toBe(paymentId);
    expect(res.body.charge_id).toBe(chargeId);
    expect(res.body.amount).toBe(50);
  });

  test("vet tech can create an allocation", async () => {
    const res = await createAlloc(
      vetTechToken,
      allocationPayload(paymentId, chargeId),
    );
    expect(res.status).toBe(201);
  });

  test("office staff can create an allocation", async () => {
    const res = await createAlloc(
      officeStaffToken,
      allocationPayload(paymentId, chargeId),
    );
    expect(res.status).toBe(201);
  });

  test("veterinarian can create an allocation", async () => {
    const res = await createAlloc(
      vetToken,
      allocationPayload(paymentId, chargeId),
    );
    expect(res.status).toBe(201);
  });

  test("allocation stores the correct client_id from the payment", async () => {
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId),
    );
    expect(res.status).toBe(201);
    expect(res.body.client_id).toBeDefined();
  });

  test("allows a negative amount (reversing entry)", async () => {
    await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId, { amount: 50 }),
    );
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId, {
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
      allocationPayload(voidedPaymentId, chargeId),
    );
    expect(res.status).toBe(400);
  });

  test("returns 400 when payment and charge belong to different clients", async () => {
    // paymentId belongs to client1, chargeId2 belongs to client2
    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId2),
    );
    expect(res.status).toBe(400);
  });

  test("returns 404 when payment does not exist", async () => {
    const fakeId = "000000000000000000000001";
    const res = await createAlloc(
      adminToken,
      allocationPayload(fakeId, chargeId),
    );
    expect(res.status).toBe(404);
  });

  test("returns 404 when charge does not exist", async () => {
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
      .send(allocationPayload(paymentId, chargeId));
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/payment/:paymentId ───────────────────────────────────

describe("GET /api/v1/allocations/payment/:paymentId", () => {
  let adminToken, officeStaffToken;
  let paymentId, chargeId;

  beforeEach(async () => {
    ({ adminToken, officeStaffToken } = await seedRoles());
    ({ paymentId, chargeId } = await seedFixtures(adminToken));

    await Promise.all([
      createAlloc(
        adminToken,
        allocationPayload(paymentId, chargeId, { amount: 30 }),
      ),
      createAlloc(
        adminToken,
        allocationPayload(paymentId, chargeId, { amount: 20 }),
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

  test("office staff can list allocations by payment", async () => {
    const res = await request(app)
      .get(`${BASE}/payment/${paymentId}`)
      .set("Authorization", `Bearer ${officeStaffToken}`);
    expect(res.status).toBe(200);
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

// ─── GET /api/v1/allocations/charge/:chargeId ─────────────────────────────────────

describe("GET /api/v1/allocations/charge/:chargeId", () => {
  let adminToken, officeStaffToken;
  let paymentId, chargeId;

  beforeEach(async () => {
    ({ adminToken, officeStaffToken } = await seedRoles());
    ({ paymentId, chargeId } = await seedFixtures(adminToken));

    await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId, { amount: 75 }),
    );
  });

  test("admin can list allocations by charge", async () => {
    const res = await request(app)
      .get(`${BASE}/charge/${chargeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].charge_id).toBe(chargeId);
  });

  test("office staff can list allocations by charge", async () => {
    const res = await request(app)
      .get(`${BASE}/charge/${chargeId}`)
      .set("Authorization", `Bearer ${officeStaffToken}`);
    expect(res.status).toBe(200);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/charge/${chargeId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/client/:clientId ────────────────────────────────────

describe("GET /api/v1/allocations/client/:clientId", () => {
  let adminToken, officeStaffToken;
  let clientId, clientId2, paymentId, paymentId2, chargeId, chargeId2;

  beforeEach(async () => {
    ({ adminToken, officeStaffToken } = await seedRoles());
    ({ clientId, clientId2, paymentId, paymentId2, chargeId, chargeId2 } =
      await seedFixtures(adminToken));

    await Promise.all([
      createAlloc(
        adminToken,
        allocationPayload(paymentId, chargeId, { amount: 40 }),
      ),
      createAlloc(
        adminToken,
        allocationPayload(paymentId, chargeId, { amount: 35 }),
      ),
      createAlloc(
        adminToken,
        allocationPayload(paymentId2, chargeId2, { amount: 100 }),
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

  test("office staff can list allocations by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${officeStaffToken}`);
    expect(res.status).toBe(200);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/client/${clientId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/allocations/:id ───────────────────────────────────────────────────────

describe("GET /api/v1/allocations/:id", () => {
  let adminToken, officeStaffToken, allocId;
  let paymentId, chargeId;

  beforeEach(async () => {
    ({ adminToken, officeStaffToken } = await seedRoles());
    ({ paymentId, chargeId } = await seedFixtures(adminToken));

    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId),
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

  test("office staff can get an allocation by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${officeStaffToken}`);
    expect(res.status).toBe(200);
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

// ─── DELETE /api/v1/allocations/:id ─────────────────────────────────────────────────

describe("DELETE /api/v1/allocations/:id", () => {
  let adminToken, officeStaffToken, allocId;
  let paymentId, chargeId;

  beforeEach(async () => {
    ({ adminToken, officeStaffToken } = await seedRoles());
    ({ paymentId, chargeId } = await seedFixtures(adminToken));

    const res = await createAlloc(
      adminToken,
      allocationPayload(paymentId, chargeId),
    );
    allocId = res.body._id;
  });

  test("non-admin cannot delete an allocation", async () => {
    const res = await request(app)
      .delete(`${BASE}/${allocId}`)
      .set("Authorization", `Bearer ${officeStaffToken}`);
    expect(res.status).toBe(403);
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
