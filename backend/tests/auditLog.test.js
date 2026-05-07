import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/reports/audit-log";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const PATIENTS = "/api/v1/patients";
const LOCATIONS = "/api/v1/locations";
const CODES = "/api/v1/codes";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const seedRoles = async () => {
  const [adminToken, superUserToken, vetToken, petOwnerToken] =
    await Promise.all([
      seedAndAuth("audit.admin@test.com", "admin"),
      seedAndAuth("audit.super@test.com", "super user"),
      seedAndAuth("audit.vet@test.com", "veterinarian"),
      seedAndAuth("audit.po@test.com", "pet owner"),
    ]);
  return { adminToken, superUserToken, vetToken, petOwnerToken };
};

// ─── GET /api/v1/reports/audit-log ───────────────────────────────────────────

describe("GET /api/v1/reports/audit-log", () => {
  let adminToken, superUserToken, vetToken, petOwnerToken;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken, petOwnerToken } =
      await seedRoles());

    // Seed a location and a client to generate audit log entries
    await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Audit Clinic",
        address_line1: "1 Log Lane",
        city: "Trackville",
        state: "TX",
        zip_code: "75001",
      });

    await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Audit",
        last_name: "Test",
        email: "audit.test@test.com",
        phone: "5550004001",
      });
  });

  test("admin can retrieve the audit log", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("results");
    expect(res.body).toHaveProperty("total");
    expect(res.body).toHaveProperty("page");
    expect(res.body).toHaveProperty("pages");
    expect(Array.isArray(res.body.results)).toBe(true);
  });

  test("super user can access the audit log (admin role)", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${superUserToken}`);
    expect(res.status).toBe(200);
  });

  test("veterinarian cannot access the audit log", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  test("pet owner cannot access the audit log", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${petOwnerToken}`);
    expect(res.status).toBe(403);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });

  test("audit log contains entries from seeded resources", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    // At minimum: create entries for Location, Client, and User registrations
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.results.length).toBeGreaterThan(0);
  });

  test("each result has required fields", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const entry = res.body.results[0];
    expect(entry).toHaveProperty("resource");
    expect(entry).toHaveProperty("resource_id");
    expect(entry).toHaveProperty("action");
    expect(entry).toHaveProperty("changed_at");
    expect(entry).toHaveProperty("changes");
    expect(Array.isArray(entry.changes)).toBe(true);
  });

  test("results are sorted newest-first by default", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const dates = res.body.results.map((e) => new Date(e.changed_at).getTime());
    for (let i = 1; i < dates.length; i++) {
      expect(dates[i - 1]).toBeGreaterThanOrEqual(dates[i]);
    }
  });
});

// ─── FILTERING ────────────────────────────────────────────────────────────────

describe("GET /api/v1/reports/audit-log — filtering", () => {
  let adminToken;
  let locationId, clientId, patientId;

  beforeEach(async () => {
    ({ adminToken } = await seedRoles());

    const locationRes = await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Filter Clinic",
        address_line1: "2 Filter St",
        city: "Queryton",
        state: "CA",
        zip_code: "90210",
      });
    locationId = locationRes.body._id;

    const clientRes = await request(app)
      .post(CLIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Filter",
        last_name: "Client",
        email: "filter.audit@test.com",
        phone: "5550006001",
      });
    clientId = clientRes.body._id;

    const patientRes = await request(app)
      .post(PATIENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "FilterPet",
        species: "feline",
        primary_client_id: clientId,
      });
    patientId = patientRes.body._id;
  });

  test("can filter by resource type", async () => {
    const res = await request(app)
      .get(`${BASE}?resource=Patient`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    res.body.results.forEach((e) => expect(e.resource).toBe("Patient"));
  });

  test("can filter by resource_id", async () => {
    const res = await request(app)
      .get(`${BASE}?resource_id=${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.results.length).toBeGreaterThan(0);
    res.body.results.forEach((e) => expect(e.resource_id).toBe(patientId));
  });

  test("can filter by action = create", async () => {
    const res = await request(app)
      .get(`${BASE}?action=create`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    res.body.results.forEach((e) => expect(e.action).toBe("create"));
  });

  test("can filter by action = update — returns update entries after a PUT", async () => {
    // Create a patient then update it to generate an "update" entry
    await request(app)
      .put(`${PATIENTS}/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "UpdatedPet" });

    const res = await request(app)
      .get(`${BASE}?action=update&resource=Patient`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.results.length).toBeGreaterThan(0);
    res.body.results.forEach((e) => {
      expect(e.action).toBe("update");
      expect(e.resource).toBe("Patient");
    });
  });

  test("can filter by action = delete — returns delete entry after a DELETE", async () => {
    // Create a code catalog entry then delete it; deleteOne() on the document
    // fires the auditLogPlugin's deleteOne document middleware
    const createRes = await request(app)
      .post(CODES)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        code_type: "service",
        code: "DEL001",
        description: "Delete Test",
      });
    const codeId = createRes.body._id;

    await request(app)
      .delete(`${CODES}/${codeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    const res = await request(app)
      .get(`${BASE}?action=delete&resource=CodeCatalog`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.results.length).toBeGreaterThan(0);
    res.body.results.forEach((e) => expect(e.action).toBe("delete"));
  });

  test("can filter by date range using from and to", async () => {
    const from = new Date(Date.now() - 60 * 1000).toISOString(); // 1 min ago
    const to = new Date(Date.now() + 60 * 1000).toISOString(); // 1 min ahead

    const res = await request(app)
      .get(`${BASE}?from=${from}&to=${to}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
    res.body.results.forEach((e) => {
      const t = new Date(e.changed_at).getTime();
      expect(t).toBeGreaterThanOrEqual(new Date(from).getTime());
      expect(t).toBeLessThanOrEqual(new Date(to).getTime());
    });
  });

  test("from date in the future returns empty results", async () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const res = await request(app)
      .get(`${BASE}?from=${future}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.results.length).toBe(0);
  });

  test("resource filter with no matching entries returns empty results", async () => {
    const res = await request(app)
      .get(`${BASE}?resource=NonExistentModel`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.results.length).toBe(0);
  });
});

// ─── PAGINATION ───────────────────────────────────────────────────────────────

describe("GET /api/v1/reports/audit-log — pagination", () => {
  let adminToken;

  beforeEach(async () => {
    ({ adminToken } = await seedRoles());

    // Seed 5 clients to guarantee multiple audit entries
    await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post(CLIENTS)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ first_name: `Pag${i}`, last_name: "Client" }),
      ),
    );
  });

  test("default page and limit are applied", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.page).toBe(1);
    expect(res.body.results.length).toBeLessThanOrEqual(25);
  });

  test("custom limit is respected", async () => {
    const res = await request(app)
      .get(`${BASE}?limit=2`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.results.length).toBeLessThanOrEqual(2);
    expect(res.body.pages).toBe(Math.ceil(res.body.total / 2));
  });

  test("page 2 returns different results than page 1", async () => {
    const page1 = await request(app)
      .get(`${BASE}?limit=2&page=1`)
      .set("Authorization", `Bearer ${adminToken}`);
    const page2 = await request(app)
      .get(`${BASE}?limit=2&page=2`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(page1.status).toBe(200);
    expect(page2.status).toBe(200);

    const ids1 = page1.body.results.map((e) => e._id);
    const ids2 = page2.body.results.map((e) => e._id);
    const overlap = ids1.filter((id) => ids2.includes(id));
    expect(overlap.length).toBe(0);
  });

  test("limit is capped at 100", async () => {
    const res = await request(app)
      .get(`${BASE}?limit=9999`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.results.length).toBeLessThanOrEqual(100);
  });
});
