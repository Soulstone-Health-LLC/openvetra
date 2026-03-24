import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/persons";
const USERS = "/api/v1/users";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

// Register a pet owner and return a JWT token
const registerAndAuth = async (email, password = "Password123!") => {
  await request(app).post(`${USERS}/register`).send({ email, password });
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

// Seed a user with a given role directly in DB and return a JWT token
const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

// Create a person profile via the API for the given token
const createProfile = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create person profile ─────────────────────────────────────────

describe("POST /api/v1/persons/", () => {
  let token;

  beforeEach(async () => {
    token = await registerAndAuth("create.person@example.com");
  });

  it("returns 201 and creates a profile for the authenticated user", async () => {
    const res = await createProfile(token, {
      first_name: "Jane",
      last_name: "Smith",
    });

    expect(res.status).toBe(201);
    expect(res.body.first_name).toBe("Jane");
    expect(res.body.last_name).toBe("Smith");
    expect(res.body.is_active).toBe(true);
  });

  it("returns full_name and display_name virtuals", async () => {
    const res = await createProfile(token, {
      first_name: "Jane",
      middle_name: "Marie",
      last_name: "Smith",
      suffix: "DVM",
    });

    expect(res.status).toBe(201);
    expect(res.body.full_name).toBe("Jane Marie Smith, DVM");
    expect(res.body.display_name).toBe("Jane Smith, DVM");
  });

  it("returns correct virtuals without suffix or middle name", async () => {
    const res = await createProfile(token, {
      first_name: "Jane",
      last_name: "Smith",
    });

    expect(res.status).toBe(201);
    expect(res.body.full_name).toBe("Jane Smith");
    expect(res.body.display_name).toBe("Jane Smith");
  });

  it("sets user_id to the authenticated user regardless of body content", async () => {
    const fakeId = "000000000000000000000001";
    const res = await createProfile(token, {
      first_name: "Jane",
      last_name: "Smith",
      user_id: fakeId,
    });

    expect(res.status).toBe(201);
    expect(res.body.user_id).not.toBe(fakeId);
  });

  it("returns 400 if profile already exists for the user", async () => {
    await createProfile(token, { first_name: "Jane", last_name: "Smith" });

    const res = await createProfile(token, {
      first_name: "Jane",
      last_name: "Smith",
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it("returns 400 if first_name is missing", async () => {
    const res = await createProfile(token, { last_name: "Smith" });

    expect(res.status).toBe(400);
  });

  it("returns 400 if last_name is missing", async () => {
    const res = await createProfile(token, { first_name: "Jane" });

    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid suffix value", async () => {
    const res = await createProfile(token, {
      first_name: "Jane",
      last_name: "Smith",
      suffix: "MD",
    });

    expect(res.status).toBe(400);
  });

  it("returns 401 if not authenticated", async () => {
    const res = await request(app)
      .post(BASE)
      .send({ first_name: "Jane", last_name: "Smith" });

    expect(res.status).toBe(401);
  });
});

// ─── GET /profile — own profile ───────────────────────────────────────────────

describe("GET /api/v1/persons/profile", () => {
  let token;

  beforeEach(async () => {
    token = await registerAndAuth("get.profile@example.com");
    await createProfile(token, { first_name: "Alice", last_name: "Jones" });
  });

  it("returns 200 and the authenticated user's profile", async () => {
    const res = await request(app)
      .get(`${BASE}/profile`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.first_name).toBe("Alice");
    expect(res.body.last_name).toBe("Jones");
  });

  it("returns full_name and display_name virtuals", async () => {
    const res = await request(app)
      .get(`${BASE}/profile`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.body.full_name).toBe("Alice Jones");
    expect(res.body.display_name).toBe("Alice Jones");
  });

  it("returns 404 if no profile exists", async () => {
    const noProfileToken = await registerAndAuth("no.profile@example.com");

    const res = await request(app)
      .get(`${BASE}/profile`)
      .set("Authorization", `Bearer ${noProfileToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 401 if not authenticated", async () => {
    const res = await request(app).get(`${BASE}/profile`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /profile — update own profile ───────────────────────────────────────

describe("PUT /api/v1/persons/profile", () => {
  let token;

  beforeEach(async () => {
    token = await registerAndAuth("put.profile@example.com");
    await createProfile(token, {
      first_name: "Bob",
      middle_name: "Lee",
      last_name: "Brown",
    });
  });

  it("returns 200 and updates allowed fields", async () => {
    const res = await request(app)
      .put(`${BASE}/profile`)
      .set("Authorization", `Bearer ${token}`)
      .send({ last_name: "Green" });

    expect(res.status).toBe(200);
    expect(res.body.last_name).toBe("Green");
    expect(res.body.first_name).toBe("Bob");
  });

  it("updates the full_name virtual after a name change", async () => {
    const res = await request(app)
      .put(`${BASE}/profile`)
      .set("Authorization", `Bearer ${token}`)
      .send({ first_name: "Rob", last_name: "Green", suffix: "CVT" });

    expect(res.status).toBe(200);
    expect(res.body.full_name).toBe("Rob Lee Green, CVT");
    expect(res.body.display_name).toBe("Rob Green, CVT");
  });

  it("clears middle_name when null is sent", async () => {
    const res = await request(app)
      .put(`${BASE}/profile`)
      .set("Authorization", `Bearer ${token}`)
      .send({ middle_name: null });

    expect(res.status).toBe(200);
    expect(res.body.middle_name).toBeFalsy();
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/profile`)
      .set("Authorization", `Bearer ${token}`)
      .send({ first_name: "Robert" });

    expect(res.status).toBe(200);
    expect(res.body.middle_name).toBe("Lee");
    expect(res.body.last_name).toBe("Brown");
  });

  it("returns 404 if no profile exists", async () => {
    const noProfileToken = await registerAndAuth("no.profile.put@example.com");

    const res = await request(app)
      .put(`${BASE}/profile`)
      .set("Authorization", `Bearer ${noProfileToken}`)
      .send({ first_name: "Ghost" });

    expect(res.status).toBe(404);
  });

  it("returns 401 if not authenticated", async () => {
    const res = await request(app)
      .put(`${BASE}/profile`)
      .send({ first_name: "Ghost" });

    expect(res.status).toBe(401);
  });
});

// ─── GET /user/:userId — get person by user ID ───────────────────────────────

describe("GET /api/v1/persons/user/:userId", () => {
  let viewerToken;
  let targetUserId;

  beforeEach(async () => {
    viewerToken = await registerAndAuth("viewer@example.com");

    const targetToken = await registerAndAuth("byuserid.target@example.com");

    const profileRes = await createProfile(targetToken, {
      first_name: "Target",
      last_name: "User",
    });
    targetUserId = profileRes.body.user_id;
  });

  it("returns 200 and the person profile for a valid user ID", async () => {
    const res = await request(app)
      .get(`${BASE}/user/${targetUserId}`)
      .set("Authorization", `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.first_name).toBe("Target");
    expect(String(res.body.user_id)).toBe(String(targetUserId));
  });

  it("returns 404 if no profile exists for that user ID", async () => {
    const res = await request(app)
      .get(`${BASE}/user/000000000000000000000000`)
      .set("Authorization", `Bearer ${viewerToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 401 if not authenticated", async () => {
    const res = await request(app).get(`${BASE}/user/${targetUserId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all persons (admin, super user) ─────────────────────────────

describe("GET /api/v1/persons/", () => {
  let adminToken;
  let superUserToken;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.admin@persons.test", "admin");
    superUserToken = await seedAndAuth("list.super@persons.test", "super user");

    // Create two person profiles
    const t1 = await registerAndAuth("list.person1@example.com");
    const t2 = await registerAndAuth("list.person2@example.com");
    await createProfile(t1, { first_name: "One", last_name: "Person" });
    await createProfile(t2, { first_name: "Two", last_name: "Person" });
  });

  it("returns 200 and array of persons for admin", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 200 and array of persons for super user", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("returns 403 for a pet owner", async () => {
    const petOwnerToken = await registerAndAuth("list.petowner@example.com");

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

// ─── GET /:id — get person by ID (admin, super user) ─────────────────────────

describe("GET /api/v1/persons/:id", () => {
  let adminToken;
  let superUserToken;
  let personId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.admin@persons.test", "admin");
    superUserToken = await seedAndAuth(
      "getid.super@persons.test",
      "super user",
    );

    const token = await registerAndAuth("getid.target@example.com");
    const res = await createProfile(token, {
      first_name: "Find",
      last_name: "Me",
    });
    personId = res.body._id;
  });

  it("returns 200 and the person for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(personId);
    expect(res.body.first_name).toBe("Find");
  });

  it("returns 200 and the person for super user", async () => {
    const res = await request(app)
      .get(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(personId);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for a pet owner", async () => {
    const petOwnerToken = await registerAndAuth("getid.petowner@example.com");

    const res = await request(app)
      .get(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${personId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — admin update person ──────────────────────────────────────────

describe("PUT /api/v1/persons/:id", () => {
  let adminToken;
  let personId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("putid.admin@persons.test", "admin");

    const token = await registerAndAuth("putid.target@example.com");
    const res = await createProfile(token, {
      first_name: "Edit",
      last_name: "Me",
    });
    personId = res.body._id;
  });

  it("returns 200 and updates the person for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ last_name: "Updated" });

    expect(res.status).toBe(200);
    expect(res.body.last_name).toBe("Updated");
  });

  it("admin can update is_active", async () => {
    const res = await request(app)
      .put(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ is_active: false });

    expect(res.status).toBe(200);
    expect(res.body.is_active).toBe(false);
  });

  it("admin can add a suffix", async () => {
    const res = await request(app)
      .put(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ suffix: "VMD" });

    expect(res.status).toBe(200);
    expect(res.body.suffix).toBe("VMD");
    expect(res.body.display_name).toBe("Edit Me, VMD");
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ last_name: "Ghost" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for a non-admin (super user cannot use PUT /:id)", async () => {
    const superToken = await seedAndAuth(
      "putid.super@persons.test",
      "super user",
    );

    const res = await request(app)
      .put(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ last_name: "Blocked" });

    expect(res.status).toBe(403);
  });

  it("returns 403 for a pet owner", async () => {
    const petOwnerToken = await registerAndAuth("putid.petowner@example.com");

    const res = await request(app)
      .put(`${BASE}/${personId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`)
      .send({ last_name: "Blocked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${personId}`)
      .send({ last_name: "Ghost" });

    expect(res.status).toBe(401);
  });
});
