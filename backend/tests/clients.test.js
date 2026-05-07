import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/clients";
const USERS = "/api/v1/users";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const validClient = {
  first_name: "Jane",
  last_name: "Smith",
  email: "jane.smith@example.com",
  phone: "555-0100",
};

const createClient = (token, data = validClient) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create client ───────────────────────────────────────────────────

describe("POST /api/v1/clients/", () => {
  let adminToken;
  let superUserToken;
  let receptionistToken;
  let vetToken;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.cl.admin@example.com", "admin");
    superUserToken = await seedAndAuth(
      "create.cl.su@example.com",
      "super user",
    );
    receptionistToken = await seedAndAuth(
      "create.cl.rec@example.com",
      "receptionist",
    );
    vetToken = await seedAndAuth("create.cl.vet@example.com", "veterinarian");
  });

  it("returns 201 and creates a client for admin", async () => {
    const res = await createClient(adminToken);

    expect(res.status).toBe(201);
    expect(res.body.first_name).toBe("Jane");
    expect(res.body.last_name).toBe("Smith");
    expect(res.body.is_active).toBe(true);
    expect(res.body.portal_user_id).toBeNull();
  });

  it("returns 201 for super user", async () => {
    const res = await createClient(superUserToken, {
      ...validClient,
      last_name: "SuperSmith",
    });

    expect(res.status).toBe(201);
  });

  it("returns 201 for receptionist", async () => {
    const res = await createClient(receptionistToken, {
      ...validClient,
      last_name: "RecSmith",
    });

    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const res = await createClient(adminToken, {
      ...validClient,
      last_name: "FullSmith",
      email: "client@example.com",
      phone: "555-0100",
      address_line1: "123 Oak St",
      address_line2: "Apt 4",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
      notes: "Prefers morning appointments",
    });

    expect(res.status).toBe(201);
    expect(res.body.email).toBe("client@example.com");
    expect(res.body.phone).toBe("555-0100");
    expect(res.body.city).toBe("Springfield");
    expect(res.body.notes).toBe("Prefers morning appointments");
  });

  it("stores email in lowercase", async () => {
    const res = await createClient(adminToken, {
      ...validClient,
      last_name: "CaseSmith",
      email: "UPPER@EXAMPLE.COM",
    });

    expect(res.status).toBe(201);
    expect(res.body.email).toBe("upper@example.com");
  });

  it("returns 400 if first_name is missing", async () => {
    const { first_name: _omit, ...noFirst } = validClient;
    const res = await createClient(adminToken, noFirst);

    expect(res.status).toBe(400);
  });

  it("returns 400 if last_name is missing", async () => {
    const { last_name: _omit, ...noLast } = validClient;
    const res = await createClient(adminToken, noLast);

    expect(res.status).toBe(400);
  });

  it("returns 400 if email is missing", async () => {
    const { email: _omit, ...noEmail } = validClient;
    const res = await createClient(adminToken, noEmail);

    expect(res.status).toBe(400);
  });

  it("returns 400 if phone is missing", async () => {
    const { phone: _omit, ...noPhone } = validClient;
    const res = await createClient(adminToken, noPhone);

    expect(res.status).toBe(400);
  });

  it("returns 403 for veterinarian", async () => {
    const res = await createClient(vetToken);

    expect(res.status).toBe(403);
  });

  it("returns 403 for vet tech", async () => {
    const vetTechToken = await seedAndAuth(
      "create.cl.vt@example.com",
      "vet tech",
    );

    const res = await createClient(vetTechToken);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).post(BASE).send(validClient);

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all clients ─────────────────────────────────────────────────

describe("GET /api/v1/clients/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.cl.admin@example.com", "admin");
    vetToken = await seedAndAuth("list.cl.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("list.cl.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "list.cl.rec@example.com",
      "receptionist",
    );

    await createClient(adminToken, {
      first_name: "Alice",
      last_name: "Baker",
      email: "alice.baker@example.com",
      phone: "555-0201",
    });
    await createClient(adminToken, {
      first_name: "Bob",
      last_name: "Adams",
      email: "bob.adams@example.com",
      phone: "555-0202",
    });
  });

  it("returns 200 and array of clients for admin", async () => {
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

  it("results are sorted by last_name then first_name ascending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const names = res.body.data.map((c) => c.last_name);
    expect(names).toEqual([...names].sort());
  });

  it("returns 403 for pet owner", async () => {
    const petOwnerToken = await seedAndAuth(
      "list.cl.po@example.com",
      "pet owner",
    );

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

// ─── GET /:id — get client by ID ──────────────────────────────────────────────

describe("GET /api/v1/clients/:id", () => {
  let adminToken;
  let receptionistToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.cl.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "getid.cl.rec@example.com",
      "receptionist",
    );

    const res = await createClient(adminToken, {
      first_name: "Target",
      last_name: "Client",
      email: "target.client@example.com",
      phone: "555-0300",
    });
    clientId = res.body._id;
  });

  it("returns 200 and the client for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(clientId);
    expect(res.body.first_name).toBe("Target");
  });

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for pet owner", async () => {
    const petOwnerToken = await seedAndAuth(
      "getid.cl.po@example.com",
      "pet owner",
    );

    const res = await request(app)
      .get(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${clientId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update client ─────────────────────────────────────────────────

describe("PUT /api/v1/clients/:id", () => {
  let adminToken;
  let receptionistToken;
  let vetToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.cl.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "put.cl.rec@example.com",
      "receptionist",
    );
    vetToken = await seedAndAuth("put.cl.vet@example.com", "veterinarian");

    const res = await createClient(adminToken, {
      first_name: "Update",
      last_name: "Me",
      email: "update.me@example.com",
      phone: "555-0400",
    });
    clientId = res.body._id;
  });

  it("returns 200 and updates fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ first_name: "Updated", phone: "555-9999" });

    expect(res.status).toBe(200);
    expect(res.body.first_name).toBe("Updated");
    expect(res.body.phone).toBe("555-9999");
  });

  it("returns 200 and updates fields for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ last_name: "Updated" });

    expect(res.status).toBe(200);
    expect(res.body.last_name).toBe("Updated");
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ phone: "555-1234" });

    expect(res.status).toBe(200);
    expect(res.body.first_name).toBe("Update");
    expect(res.body.phone).toBe("555-1234");
  });

  it("clears notes when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Some note" });

    const res = await request(app)
      .put(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: null });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBeFalsy();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ first_name: "Nobody" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ first_name: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}`)
      .send({ first_name: "Nobody" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/activate ────────────────────────────────────────────────────────

describe("PUT /api/v1/clients/:id/activate", () => {
  let adminToken;
  let receptionistToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("act.cl.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "act.cl.rec@example.com",
      "receptionist",
    );

    const created = await createClient(adminToken, {
      first_name: "Activate",
      last_name: "Me",
      email: "activate.me@example.com",
      phone: "555-0500",
    });
    clientId = created.body._id;

    await request(app)
      .put(`${BASE}/${clientId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("returns 200 and sets is_active to true", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}/activate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.is_active).toBe(true);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/activate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}/activate`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).put(`${BASE}/${clientId}/activate`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/deactivate ──────────────────────────────────────────────────────

describe("PUT /api/v1/clients/:id/deactivate", () => {
  let adminToken;
  let receptionistToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("deact.cl.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "deact.cl.rec@example.com",
      "receptionist",
    );

    const res = await createClient(adminToken, {
      first_name: "Deactivate",
      last_name: "Me",
      email: "deactivate.me@example.com",
      phone: "555-0600",
    });
    clientId = res.body._id;
  });

  it("returns 200 and sets is_active to false", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.is_active).toBe(false);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${clientId}/deactivate`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).put(`${BASE}/${clientId}/deactivate`);
    expect(res.status).toBe(401);
  });
});

// ─── POST /:id/invite-portal ──────────────────────────────────────────────────

describe("POST /api/v1/clients/:id/invite-portal", () => {
  let adminToken;
  let superUserToken;
  let receptionistToken;
  let clientWithEmail;

  beforeEach(async () => {
    adminToken = await seedAndAuth("invite.cl.admin@example.com", "admin");
    superUserToken = await seedAndAuth(
      "invite.cl.su@example.com",
      "super user",
    );
    receptionistToken = await seedAndAuth(
      "invite.cl.rec@example.com",
      "receptionist",
    );

    const r1 = await createClient(adminToken, {
      first_name: "Portal",
      last_name: "Client",
      email: "portalclient@example.com",
      phone: "555-0700",
    });
    clientWithEmail = r1.body._id;
  });

  it("returns 200 and includes the target email for admin", async () => {
    const res = await request(app)
      .post(`${BASE}/${clientWithEmail}/invite-portal`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe("portalclient@example.com");
  });

  it("returns 200 for super user", async () => {
    const res = await request(app)
      .post(`${BASE}/${clientWithEmail}/invite-portal`)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(200);
  });

  // Note: "client has no email" case is not testable via the API since email is
  // now a required field. The guard in invitePortal remains as a safety net for
  // pre-existing data.

  it("returns 404 for a non-existent client", async () => {
    const res = await request(app)
      .post(`${BASE}/000000000000000000000000/invite-portal`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .post(`${BASE}/${clientWithEmail}/invite-portal`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).post(
      `${BASE}/${clientWithEmail}/invite-portal`,
    );
    expect(res.status).toBe(401);
  });
});
