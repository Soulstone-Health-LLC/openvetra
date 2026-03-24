import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/codes";
const USERS = "/api/v1/users";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const seedAllRoles = async () => {
  const [
    adminToken,
    superUserToken,
    vetToken,
    vetTechToken,
    receptionistToken,
  ] = await Promise.all([
    seedAndAuth("codeadmin@test.com", "admin"),
    seedAndAuth("codesuper@test.com", "super user"),
    seedAndAuth("codevet@test.com", "veterinarian"),
    seedAndAuth("codevt@test.com", "vet tech"),
    seedAndAuth("coderec@test.com", "receptionist"),
  ]);
  return {
    adminToken,
    superUserToken,
    vetToken,
    vetTechToken,
    receptionistToken,
  };
};

const codePayload = (overrides = {}) => ({
  code_type: "diagnosis",
  code: "D001",
  system: "ICD-10",
  description: "Sample diagnosis code",
  amount: 75.0,
  tax_rate: 0,
  ...overrides,
});

// ─── POST /api/v1/codes ───────────────────────────────────────────────────────

describe("POST /api/v1/codes", () => {
  let adminToken, superUserToken, vetToken, receptionistToken;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken, receptionistToken } =
      await seedAllRoles());
  });

  test("admin can create a code catalog entry", async () => {
    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(codePayload());

    expect(res.status).toBe(201);
    expect(res.body.code).toBe("D001");
    expect(res.body.code_type).toBe("diagnosis");
    expect(res.body.description).toBe("Sample diagnosis code");
    expect(res.body.is_active).toBe(true);
  });

  test("super user can create a code catalog entry", async () => {
    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${superUserToken}`)
      .send(codePayload({ code: "D002" }));

    expect(res.status).toBe(201);
    expect(res.body.code).toBe("D002");
  });

  test("veterinarian cannot create a code catalog entry", async () => {
    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${vetToken}`)
      .send(codePayload({ code: "D003" }));

    expect(res.status).toBe(403);
  });

  test("receptionist cannot create a code catalog entry", async () => {
    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send(codePayload({ code: "D004" }));

    expect(res.status).toBe(403);
  });

  test("returns 400 when required fields are missing", async () => {
    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: "X001" }); // missing code_type and description

    expect(res.status).toBe(400);
  });

  test("returns 400 for invalid code_type enum value", async () => {
    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(codePayload({ code: "X999", code_type: "invalid_type" }));

    expect(res.status).toBe(400);
  });

  test("returns 400 for duplicate code+code_type+system combination", async () => {
    await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(codePayload());

    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(codePayload()); // exact duplicate

    expect(res.status).toBe(400);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .post(BASE)
      .send(codePayload({ code: "D099" }));

    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/codes ────────────────────────────────────────────────────────

describe("GET /api/v1/codes", () => {
  let adminToken, superUserToken, vetToken, vetTechToken, receptionistToken;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken, vetTechToken, receptionistToken } =
      await seedAllRoles());

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);

    await Promise.all([
      request(app)
        .post(BASE)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(
          codePayload({
            code: "S001",
            code_type: "service",
            system: "AVMA",
            description: "Wellness exam service",
          }),
        ),
      request(app)
        .post(BASE)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(
          codePayload({
            code: "S002",
            code_type: "service",
            system: "AVMA",
            description: "Dental cleaning service",
          }),
        ),
      request(app)
        .post(BASE)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(
          codePayload({
            code: "S003",
            code_type: "service",
            system: "AVMA",
            description: "Retired service code",
            is_active: false,
          }),
        ),
      request(app)
        .post(BASE)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(
          codePayload({
            code: "D010",
            description: "Expired diagnosis",
            effective_from: lastMonth.toISOString(),
            effective_to: lastWeek.toISOString(),
          }),
        ),
      request(app)
        .post(BASE)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(
          codePayload({
            code: "D011",
            description: "Future diagnosis",
            effective_from: tomorrow.toISOString(),
          }),
        ),
    ]);
  });

  test("all 5 roles can list code catalog entries", async () => {
    for (const token of [
      adminToken,
      superUserToken,
      vetToken,
      vetTechToken,
      receptionistToken,
    ]) {
      const res = await request(app)
        .get(BASE)
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    }
  });

  test("default response includes only active entries effective today", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    res.body.forEach((e) => expect(e.is_active).toBe(true));
    const codes = res.body.map((e) => e.code);
    expect(codes).not.toContain("D010"); // expired
    expect(codes).not.toContain("D011"); // not yet effective
    expect(codes).not.toContain("S003"); // inactive
  });

  test("filter by code_type returns only matching entries", async () => {
    const res = await request(app)
      .get(`${BASE}?code_type=service`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    res.body.forEach((e) => expect(e.code_type).toBe("service"));
    const codes = res.body.map((e) => e.code);
    expect(codes).toContain("S001");
    expect(codes).toContain("S002");
    expect(codes).not.toContain("D001");
  });

  test("filter by system returns only matching entries", async () => {
    const res = await request(app)
      .get(`${BASE}?system=AVMA`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    res.body.forEach((e) => expect(e.system).toBe("AVMA"));
  });

  test("keyword search q matches code and description", async () => {
    const res = await request(app)
      .get(`${BASE}?q=dental`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const codes = res.body.map((e) => e.code);
    expect(codes).toContain("S002"); // "Dental cleaning service"
  });

  test("is_active=false returns only inactive entries", async () => {
    const res = await request(app)
      .get(`${BASE}?is_active=false`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    res.body.forEach((e) => expect(e.is_active).toBe(false));
  });

  test("is_active=all returns both active and inactive entries", async () => {
    const res = await request(app)
      .get(`${BASE}?is_active=all`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const activeFlags = res.body.map((e) => e.is_active);
    expect(activeFlags).toContain(true);
    expect(activeFlags).toContain(false);
  });

  test("as_of=all skips date filter and includes expired/future codes", async () => {
    const res = await request(app)
      .get(`${BASE}?as_of=all&is_active=all`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const codes = res.body.map((e) => e.code);
    expect(codes).toContain("D010"); // expired
    expect(codes).toContain("D011"); // not yet effective
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/codes/:id ────────────────────────────────────────────────────

describe("GET /api/v1/codes/:id", () => {
  let adminToken, vetToken, receptionistToken, entryId;

  beforeEach(async () => {
    ({ adminToken, vetToken, receptionistToken } = await seedAllRoles());

    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        codePayload({
          code: "V001",
          code_type: "vaccine",
          description: "Rabies vaccine",
        }),
      );
    entryId = res.body._id;
  });

  test("admin can get a code entry by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(entryId);
    expect(res.body.code).toBe("V001");
  });

  test("veterinarian can get a code entry by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
  });

  test("receptionist can get a code entry by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(200);
  });

  test("returns 404 for non-existent entry", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .get(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/${entryId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /api/v1/codes/:id ────────────────────────────────────────────────────

describe("PUT /api/v1/codes/:id", () => {
  let adminToken, superUserToken, vetToken, entryId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken } = await seedAllRoles());

    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        codePayload({
          code: "L001",
          code_type: "lab-test",
          description: "Heartworm test",
        }),
      );
    entryId = res.body._id;
  });

  test("admin can update a code catalog entry", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Heartworm antigen test", amount: 45.0 });

    expect(res.status).toBe(200);
    expect(res.body.description).toBe("Heartworm antigen test");
    expect(res.body.amount).toBeCloseTo(45.0);
  });

  test("super user can update a code catalog entry", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${superUserToken}`)
      .send({ tax_rate: 5 });

    expect(res.status).toBe(200);
    expect(res.body.tax_rate).toBe(5);
  });

  test("veterinarian cannot update a code catalog entry", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ description: "Hacked" });

    expect(res.status).toBe(403);
  });

  test("returns 404 for non-existent entry", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .put(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Ghost" });

    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}`)
      .send({ description: "Anonymous" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /api/v1/codes/:id/activate ──────────────────────────────────────────

describe("PUT /api/v1/codes/:id/activate", () => {
  let adminToken, superUserToken, vetToken, entryId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken } = await seedAllRoles());

    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        codePayload({
          code: "M001",
          code_type: "medication",
          description: "Amoxicillin",
          is_active: false,
        }),
      );
    entryId = res.body._id;
  });

  test("admin can activate an inactive code catalog entry", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}/activate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.is_active).toBe(true);
  });

  test("super user cannot activate (admin only)", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}/activate`)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(403);
  });

  test("veterinarian cannot activate (admin only)", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}/activate`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  test("returns 404 for non-existent entry", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .put(`${BASE}/${fakeId}/activate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).put(`${BASE}/${entryId}/activate`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /api/v1/codes/:id/deactivate ────────────────────────────────────────

describe("PUT /api/v1/codes/:id/deactivate", () => {
  let adminToken, superUserToken, vetToken, entryId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken } = await seedAllRoles());

    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        codePayload({
          code: "M002",
          code_type: "medication",
          description: "Cephalexin",
        }),
      );
    entryId = res.body._id;
  });

  test("admin can deactivate a code catalog entry", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.is_active).toBe(false);
  });

  test("super user cannot deactivate (admin only)", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}/deactivate`)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(403);
  });

  test("veterinarian cannot deactivate (admin only)", async () => {
    const res = await request(app)
      .put(`${BASE}/${entryId}/deactivate`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  test("returns 404 for non-existent entry", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .put(`${BASE}/${fakeId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).put(`${BASE}/${entryId}/deactivate`);
    expect(res.status).toBe(401);
  });
});

// ─── DELETE /api/v1/codes/:id ─────────────────────────────────────────────────

describe("DELETE /api/v1/codes/:id", () => {
  let adminToken, superUserToken, vetToken, entryId;

  beforeEach(async () => {
    ({ adminToken, superUserToken, vetToken } = await seedAllRoles());

    const res = await request(app)
      .post(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        codePayload({
          code: "DEL001",
          code_type: "service",
          system: "CUSTOM",
          description: "Code to be deleted",
        }),
      );
    entryId = res.body._id;
  });

  test("super user cannot delete (admin only)", async () => {
    const res = await request(app)
      .delete(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${superUserToken}`);

    expect(res.status).toBe(403);
  });

  test("veterinarian cannot delete (admin only)", async () => {
    const res = await request(app)
      .delete(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(403);
  });

  test("returns 404 for non-existent entry", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .delete(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).delete(`${BASE}/${entryId}`);
    expect(res.status).toBe(401);
  });

  test("admin can delete a code catalog entry", async () => {
    const res = await request(app)
      .delete(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  test("deleted entry returns 404 on subsequent GET", async () => {
    await request(app)
      .delete(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    const res = await request(app)
      .get(`${BASE}/${entryId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});
