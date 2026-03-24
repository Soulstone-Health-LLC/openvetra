import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/locations";
const USERS = "/api/v1/users";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const registerAndAuth = async (email, password = "Password123!") => {
  await request(app).post(`${USERS}/register`).send({ email, password });
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const validLocation = {
  name: "Main Street Clinic",
  address_line1: "123 Main St",
  city: "Springfield",
  state: "IL",
  zip_code: "62701",
};

const createLocation = (token, data = validLocation) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create location ─────────────────────────────────────────────────

describe("POST /api/v1/locations/", () => {
  let adminToken;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.loc.admin@example.com", "admin");
  });

  it("returns 201 and creates a location for admin", async () => {
    const res = await createLocation(adminToken);

    expect(res.status).toBe(201);
    expect(res.body.name).toBe("Main Street Clinic");
    expect(res.body.city).toBe("Springfield");
    expect(res.body.state).toBe("IL");
    expect(res.body.is_active).toBe(true);
  });

  it("stores state in uppercase", async () => {
    const res = await createLocation(adminToken, {
      ...validLocation,
      state: "il",
    });

    expect(res.status).toBe(201);
    expect(res.body.state).toBe("IL");
  });

  it("accepts optional fields", async () => {
    const res = await createLocation(adminToken, {
      ...validLocation,
      name: "Full Details Clinic",
      address_line2: "Suite 200",
      phone: "555-0100",
      email: "clinic@example.com",
    });

    expect(res.status).toBe(201);
    expect(res.body.address_line2).toBe("Suite 200");
    expect(res.body.phone).toBe("555-0100");
    expect(res.body.email).toBe("clinic@example.com");
  });

  it("returns 400 if name already exists", async () => {
    await createLocation(adminToken);

    const res = await createLocation(adminToken);

    expect(res.status).toBe(400);
  });

  it("returns 400 if name is missing", async () => {
    const { name: _omit, ...noName } = validLocation;
    const res = await createLocation(adminToken, noName);

    expect(res.status).toBe(400);
  });

  it("returns 400 if address_line1 is missing", async () => {
    const { address_line1: _omit, ...noAddr } = validLocation;
    const res = await createLocation(adminToken, noAddr);

    expect(res.status).toBe(400);
  });

  it("returns 400 if city is missing", async () => {
    const { city: _omit, ...noCity } = validLocation;
    const res = await createLocation(adminToken, noCity);

    expect(res.status).toBe(400);
  });

  it("returns 400 if state is missing", async () => {
    const { state: _omit, ...noState } = validLocation;
    const res = await createLocation(adminToken, noState);

    expect(res.status).toBe(400);
  });

  it("returns 400 if zip_code is missing", async () => {
    const { zip_code: _omit, ...noZip } = validLocation;
    const res = await createLocation(adminToken, noZip);

    expect(res.status).toBe(400);
  });

  it("returns 403 for non-admin (vet)", async () => {
    const vetToken = await seedAndAuth(
      "create.loc.vet@example.com",
      "veterinarian",
    );

    const res = await createLocation(vetToken);

    expect(res.status).toBe(403);
  });

  it("returns 403 for pet owner", async () => {
    const petOwnerToken = await registerAndAuth(
      "create.loc.petowner@example.com",
    );

    const res = await createLocation(petOwnerToken);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).post(BASE).send(validLocation);

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all locations ───────────────────────────────────────────────

describe("GET /api/v1/locations/", () => {
  let adminToken;
  let vetToken;
  let petOwnerToken;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.loc.admin@example.com", "admin");
    vetToken = await seedAndAuth("list.loc.vet@example.com", "veterinarian");
    petOwnerToken = await registerAndAuth("list.loc.petowner@example.com");

    await createLocation(adminToken, { ...validLocation, name: "Clinic A" });
    await createLocation(adminToken, {
      ...validLocation,
      name: "Clinic B",
      address_line1: "456 Oak Ave",
    });
  });

  it("returns 200 and array of locations for admin", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 200 for any authenticated user (vet)", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("returns 200 for any authenticated user (pet owner)", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(200);
  });

  it("results are sorted by name ascending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const names = res.body.map((l) => l.name);
    expect(names).toEqual([...names].sort());
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── GET /:id — get location by ID ────────────────────────────────────────────

describe("GET /api/v1/locations/:id", () => {
  let adminToken;
  let vetToken;
  let locationId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.loc.admin@example.com", "admin");
    vetToken = await seedAndAuth("getid.loc.vet@example.com", "veterinarian");

    const res = await createLocation(adminToken, {
      ...validLocation,
      name: "Target Clinic",
    });
    locationId = res.body._id;
  });

  it("returns 200 and the location for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(locationId);
    expect(res.body.name).toBe("Target Clinic");
  });

  it("returns 200 for any authenticated user (vet)", async () => {
    const res = await request(app)
      .get(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(locationId);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${locationId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update location ───────────────────────────────────────────────

describe("PUT /api/v1/locations/:id", () => {
  let adminToken;
  let vetToken;
  let locationId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.loc.admin@example.com", "admin");
    vetToken = await seedAndAuth("put.loc.vet@example.com", "veterinarian");

    const res = await createLocation(adminToken, {
      ...validLocation,
      name: "Update Me Clinic",
    });
    locationId = res.body._id;
  });

  it("returns 200 and updates allowed fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Renamed Clinic", city: "Chicago" });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Renamed Clinic");
    expect(res.body.city).toBe("Chicago");
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ city: "Peoria" });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Update Me Clinic");
    expect(res.body.city).toBe("Peoria");
  });

  it("clears address_line2 when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ address_line2: "Suite 1" });

    const res = await request(app)
      .put(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ address_line2: null });

    expect(res.status).toBe(200);
    expect(res.body.address_line2).toBeFalsy();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ city: "Springfield" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for non-admin (vet)", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ city: "Rockford" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}`)
      .send({ city: "Springfield" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/activate ────────────────────────────────────────────────────────

describe("PUT /api/v1/locations/:id/activate", () => {
  let adminToken;
  let vetToken;
  let locationId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("act.loc.admin@example.com", "admin");
    vetToken = await seedAndAuth("act.loc.vet@example.com", "veterinarian");

    // Create deactivated location
    const created = await createLocation(adminToken, {
      ...validLocation,
      name: "Activate Me Clinic",
    });
    locationId = created.body._id;

    await request(app)
      .put(`${BASE}/${locationId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("returns 200 and sets is_active to true", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}/activate`)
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

  it("returns 403 for non-admin (vet)", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}/activate`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).put(`${BASE}/${locationId}/activate`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/deactivate ──────────────────────────────────────────────────────

describe("PUT /api/v1/locations/:id/deactivate", () => {
  let adminToken;
  let vetToken;
  let locationId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("deact.loc.admin@example.com", "admin");
    vetToken = await seedAndAuth("deact.loc.vet@example.com", "veterinarian");

    const res = await createLocation(adminToken, {
      ...validLocation,
      name: "Deactivate Me Clinic",
    });
    locationId = res.body._id;
  });

  it("returns 200 and sets is_active to false", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}/deactivate`)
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

  it("returns 403 for non-admin (vet)", async () => {
    const res = await request(app)
      .put(`${BASE}/${locationId}/deactivate`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).put(`${BASE}/${locationId}/deactivate`);
    expect(res.status).toBe(401);
  });
});
