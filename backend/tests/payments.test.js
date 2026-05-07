import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/payments";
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

const seedRoles = async () => {
  const [
    adminToken,
    superUserToken,
    receptionistToken,
    vetToken,
    petOwnerToken,
  ] = await Promise.all([
    seedAndAuth("pay.admin@test.com", "admin"),
    seedAndAuth("pay.super@test.com", "super user"),
    seedAndAuth("pay.rec@test.com", "receptionist"),
    seedAndAuth("pay.vet@test.com", "veterinarian"),
    seedAndAuth("pay.po@test.com", "pet owner"),
  ]);
  return {
    adminToken,
    superUserToken,
    receptionistToken,
    vetToken,
    petOwnerToken,
  };
};

const seedFixtures = async (adminToken) => {
  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Payment Clinic",
      address_line1: "10 Billing Blvd",
      city: "Moneytown",
      state: "TX",
      zip_code: "75001",
    });

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Bill",
      last_name: "Payer",
      email: "bill.payer@test.com",
      phone: "5550005001",
    });

  const clientRes2 = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Other",
      last_name: "Client",
      email: "other.pay.client@test.com",
      phone: "5550005002",
    });

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Fluffy",
      species: "feline",
      primary_client_id: clientRes.body._id,
    });

  return {
    locationId: locationRes.body._id,
    clientId: clientRes.body._id,
    clientId2: clientRes2.body._id,
    patientId: patientRes.body._id,
  };
};

const paymentPayload = (clientId, locationId, overrides = {}) => ({
  client_id: clientId,
  location_id: locationId,
  amount: 100.0,
  payment_method: "cash",
  payment_date: new Date().toISOString(),
  ...overrides,
});

const createPayment = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST /api/v1/payments ────────────────────────────────────────────────────

describe("POST /api/v1/payments", () => {
  let adminToken, superUserToken, receptionistToken, vetToken, petOwnerToken;
  let clientId, locationId, patientId;

  beforeEach(async () => {
    ({
      adminToken,
      superUserToken,
      receptionistToken,
      vetToken,
      petOwnerToken,
    } = await seedRoles());
    ({ clientId, locationId, patientId } = await seedFixtures(adminToken));
  });

  test("admin can record a payment", async () => {
    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId),
    );

    expect(res.status).toBe(201);
    expect(res.body.client_id).toBe(clientId);
    expect(res.body.location_id).toBe(locationId);
    expect(res.body.amount).toBe(100);
    expect(res.body.payment_method).toBe("cash");
    expect(res.body.status).toBe("recorded");
  });

  test("super user can record a payment", async () => {
    const res = await createPayment(
      superUserToken,
      paymentPayload(clientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  test("receptionist can record a payment", async () => {
    const res = await createPayment(
      receptionistToken,
      paymentPayload(clientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  test("veterinarian can record a payment", async () => {
    const res = await createPayment(
      vetToken,
      paymentPayload(clientId, locationId),
    );
    expect(res.status).toBe(201);
  });

  test("pet owner cannot record a payment", async () => {
    const res = await createPayment(
      petOwnerToken,
      paymentPayload(clientId, locationId),
    );
    expect(res.status).toBe(403);
  });

  test("records a patient_id when provided", async () => {
    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId, { patient_id: patientId }),
    );
    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
  });

  test("records a check payment with check_number", async () => {
    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId, {
        payment_method: "check",
        check_number: "1042",
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.check_number).toBe("1042");
  });

  test("records a credit card payment with card_last_four", async () => {
    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId, {
        payment_method: "credit card",
        card_last_four: "4242",
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.card_last_four).toBe("4242");
  });

  test("returns 400 for missing required fields", async () => {
    const res = await createPayment(adminToken, { client_id: clientId });
    expect(res.status).toBe(400);
  });

  test("returns 400 for invalid payment_method", async () => {
    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId, { payment_method: "bitcoin" }),
    );
    expect(res.status).toBe(400);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .post(BASE)
      .send(paymentPayload(clientId, locationId));
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/payments ─────────────────────────────────────────────────────

describe("GET /api/v1/payments", () => {
  let adminToken, receptionistToken, vetToken;
  let clientId, locationId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({ clientId, locationId } = await seedFixtures(adminToken));

    await Promise.all([
      createPayment(
        adminToken,
        paymentPayload(clientId, locationId, { amount: 50 }),
      ),
      createPayment(
        adminToken,
        paymentPayload(clientId, locationId, {
          amount: 75,
          payment_method: "check",
        }),
      ),
    ]);
  });

  test("admin can list payments", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
  });

  test("receptionist can list payments", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian can list payments", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
  });

  test("filter by payment_method returns matching entries", async () => {
    const res = await request(app)
      .get(`${BASE}?payment_method=check`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    res.body.forEach((p) => expect(p.payment_method).toBe("check"));
    expect(res.body.length).toBe(1);
  });

  test("filter by status returns matching entries", async () => {
    const res = await request(app)
      .get(`${BASE}?status=recorded`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    res.body.forEach((p) => expect(p.status).toBe("recorded"));
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/payments/:id ─────────────────────────────────────────────────

describe("GET /api/v1/payments/:id", () => {
  let adminToken, receptionistToken, vetToken, paymentId;
  let clientId, locationId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({ clientId, locationId } = await seedFixtures(adminToken));

    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId),
    );
    paymentId = res.body._id;
  });

  test("admin can get a payment by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(paymentId);
  });

  test("receptionist can get a payment by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian can get a payment by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
  });

  test("returns 404 for non-existent payment", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .get(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/${paymentId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /api/v1/payments/:id ─────────────────────────────────────────────────

describe("PUT /api/v1/payments/:id", () => {
  let adminToken, superUserToken, receptionistToken, paymentId;
  let clientId, locationId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, receptionistToken } = await seedRoles());
    ({ clientId, locationId } = await seedFixtures(adminToken));

    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId),
    );
    paymentId = res.body._id;
  });

  test("admin can update payment notes", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Client paid at front desk" });
    expect(res.status).toBe(200);
    expect(res.body.notes).toBe("Client paid at front desk");
  });

  test("super user can update payment notes", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${superUserToken}`)
      .send({ notes: "Updated by super user" });
    expect(res.status).toBe(200);
    expect(res.body.notes).toBe("Updated by super user");
  });

  test("receptionist cannot update payments (managers only)", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ notes: "Hack attempt" });
    expect(res.status).toBe(403);
  });

  test("cannot update a voided payment", async () => {
    // First void it
    await request(app)
      .put(`${BASE}/${paymentId}/void`)
      .set("Authorization", `Bearer ${adminToken}`);

    const res = await request(app)
      .put(`${BASE}/${paymentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Should fail" });
    expect(res.status).toBe(400);
  });

  test("returns 404 for non-existent payment", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .put(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Ghost" });
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}`)
      .send({ notes: "Anonymous" });
    expect(res.status).toBe(401);
  });
});

// ─── PUT /api/v1/payments/:id/void ───────────────────────────────────────────

describe("PUT /api/v1/payments/:id/void", () => {
  let adminToken, superUserToken, receptionistToken, paymentId;
  let clientId, locationId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, receptionistToken } = await seedRoles());
    ({ clientId, locationId } = await seedFixtures(adminToken));

    const res = await createPayment(
      adminToken,
      paymentPayload(clientId, locationId),
    );
    paymentId = res.body._id;
  });

  test("admin can void a payment", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}/void`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("voided");
  });

  test("super user can void a payment", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}/void`)
      .set("Authorization", `Bearer ${superUserToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("voided");
  });

  test("receptionist cannot void a payment (managers only)", async () => {
    const res = await request(app)
      .put(`${BASE}/${paymentId}/void`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });

  test("returns 400 when voiding an already voided payment", async () => {
    await request(app)
      .put(`${BASE}/${paymentId}/void`)
      .set("Authorization", `Bearer ${adminToken}`);

    const res = await request(app)
      .put(`${BASE}/${paymentId}/void`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  test("returns 404 for non-existent payment", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .put(`${BASE}/${fakeId}/void`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).put(`${BASE}/${paymentId}/void`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/payments/client/:clientId ────────────────────────────────────

describe("GET /api/v1/payments/client/:clientId", () => {
  let adminToken, receptionistToken, vetToken;
  let clientId, clientId2, locationId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, vetToken } = await seedRoles());
    ({ clientId, clientId2, locationId } = await seedFixtures(adminToken));

    // 2 payments for client 1, 1 for client 2
    await Promise.all([
      createPayment(
        adminToken,
        paymentPayload(clientId, locationId, { amount: 50 }),
      ),
      createPayment(
        adminToken,
        paymentPayload(clientId, locationId, { amount: 75 }),
      ),
      createPayment(
        adminToken,
        paymentPayload(clientId2, locationId, { amount: 200 }),
      ),
    ]);
  });

  test("admin can list payments by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    res.body.forEach((p) => expect(p.client_id).toBe(clientId));
  });

  test("receptionist can list payments by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian can list payments by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
  });

  test("second client only sees their own payments", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId2}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].amount).toBe(200);
  });

  test("returns empty array for client with no payments", async () => {
    const newClient = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Empty",
        last_name: "Client",
        email: "empty.pay.client@test.com",
        phone: "5550005099",
      });

    const res = await request(app)
      .get(`${BASE}/client/${newClient.body._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/client/${clientId}`);
    expect(res.status).toBe(401);
  });
});
