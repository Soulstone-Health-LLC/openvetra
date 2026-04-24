import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/practice-settings";
const USERS = "/api/v1/users";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

// Minimal 1×1 PNG bytes — valid enough for multer's mimetype check
const FAKE_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108020000009001" +
    "2e00000000c4944415478016360f8cfc000000002000171dd8d660000000049454e44ae426082",
  "hex",
);

// ─── GET /practice-settings ──────────────────────────────────────────────────

describe("GET /api/v1/practice-settings", () => {
  let adminToken;
  let vetToken;
  let petOwnerToken;

  beforeEach(async () => {
    [adminToken, vetToken, petOwnerToken] = await Promise.all([
      seedAndAuth("ps.get.admin@test.com", "admin"),
      seedAndAuth("ps.get.vet@test.com", "veterinarian"),
      seedAndAuth("ps.get.po@test.com", "pet owner"),
    ]);
  });

  test("admin can retrieve practice settings", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("practice_name");
    expect(res.body).toHaveProperty("logo_url");
    expect(res.body).toHaveProperty("address1");
    expect(res.body).toHaveProperty("address2");
    expect(res.body).toHaveProperty("city");
    expect(res.body).toHaveProperty("state");
    expect(res.body).toHaveProperty("zipcode");
    expect(res.body).toHaveProperty("phone");
    expect(res.body).toHaveProperty("email");
    expect(res.body).toHaveProperty("website");
  });

  test("veterinarian can retrieve practice settings", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
  });

  test("pet owner can retrieve practice settings", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${petOwnerToken}`);
    expect(res.status).toBe(200);
  });

  test("returns default practice_name when never configured", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.practice_name).toBe("OpenVetra");
    expect(res.body.logo_url == null || res.body.logo_url === "").toBe(true);
  });

  test("returns 401 for unauthenticated request", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /practice-settings ───────────────────────────────────────────────────

describe("PUT /api/v1/practice-settings", () => {
  let adminToken;
  let vetToken;
  let receptionistToken;

  beforeEach(async () => {
    [adminToken, vetToken, receptionistToken] = await Promise.all([
      seedAndAuth("ps.put.admin@test.com", "admin"),
      seedAndAuth("ps.put.vet@test.com", "veterinarian"),
      seedAndAuth("ps.put.rec@test.com", "receptionist"),
    ]);
  });

  test("admin can update practice_name", async () => {
    const res = await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ practice_name: "Paws & Claws Veterinary" });
    expect(res.status).toBe(200);
    expect(res.body.practice_name).toBe("Paws & Claws Veterinary");
  });

  test("admin can update headquarters contact fields", async () => {
    const payload = {
      practice_name: "Paws & Claws Veterinary",
      address1: "100 Main St",
      address2: "Suite 5",
      city: "Springfield",
      state: "IL",
      zipcode: "62701",
      phone: "(217) 555-0100",
      email: "contact@pawsandclaws.example.com",
      website: "https://pawsandclaws.example.com",
    };
    const res = await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);
    expect(res.status).toBe(200);
    expect(res.body.address1).toBe("100 Main St");
    expect(res.body.address2).toBe("Suite 5");
    expect(res.body.city).toBe("Springfield");
    expect(res.body.state).toBe("IL");
    expect(res.body.zipcode).toBe("62701");
    expect(res.body.phone).toBe("(217) 555-0100");
    expect(res.body.email).toBe("contact@pawsandclaws.example.com");
    expect(res.body.website).toBe("https://pawsandclaws.example.com");
  });

  test("headquarters fields are persisted — subsequent GET reflects them", async () => {
    await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        practice_name: "Paws & Claws Veterinary",
        city: "Springfield",
        state: "IL",
      });

    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.city).toBe("Springfield");
    expect(res.body.state).toBe("IL");
  });

  test("sending empty string for optional field stores null", async () => {
    // First set a value
    await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ practice_name: "Test Clinic", city: "Springfield" });
    // Then clear it by sending empty string
    const res = await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ practice_name: "Test Clinic", city: "" });
    expect(res.status).toBe(200);
    expect(res.body.city == null || res.body.city === "").toBe(true);
  });

  test("update is persisted — subsequent GET reflects new name", async () => {
    await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ practice_name: "Happy Tails Clinic" });

    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.practice_name).toBe("Happy Tails Clinic");
  });

  test("returns 400 when practice_name is missing from body", async () => {
    const res = await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  test("veterinarian cannot update practice settings", async () => {
    const res = await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ practice_name: "Hacked" });
    expect(res.status).toBe(403);
  });

  test("receptionist cannot update practice settings", async () => {
    const res = await request(app)
      .put(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ practice_name: "Hacked" });
    expect(res.status).toBe(403);
  });

  test("returns 401 for unauthenticated request", async () => {
    const res = await request(app).put(BASE).send({ practice_name: "Hacked" });
    expect(res.status).toBe(401);
  });
});

// ─── POST /practice-settings/logo ────────────────────────────────────────────

describe("POST /api/v1/practice-settings/logo", () => {
  let adminToken;
  let vetToken;

  beforeEach(async () => {
    [adminToken, vetToken] = await Promise.all([
      seedAndAuth("ps.logo.admin@test.com", "admin"),
      seedAndAuth("ps.logo.vet@test.com", "veterinarian"),
    ]);
  });

  test("admin can upload a PNG logo", async () => {
    const res = await request(app)
      .post(`${BASE}/logo`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", FAKE_PNG, {
        filename: "logo.png",
        contentType: "image/png",
      });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("logo_url");
    expect(res.body.logo_url).toMatch(/^\/uploads\/logos\/.+\.png$/);
  });

  test("logo_url is persisted — subsequent GET includes it", async () => {
    await request(app)
      .post(`${BASE}/logo`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", FAKE_PNG, {
        filename: "logo.png",
        contentType: "image/png",
      });

    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.logo_url).toMatch(/^\/uploads\/logos\//);
  });

  test("returns 400 when no file is attached", async () => {
    const res = await request(app)
      .post(`${BASE}/logo`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  test("returns 400 for disallowed file type (PDF)", async () => {
    const res = await request(app)
      .post(`${BASE}/logo`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", Buffer.from("%PDF-1.4"), {
        filename: "doc.pdf",
        contentType: "application/pdf",
      });
    expect(res.status).toBe(400);
  });

  test("veterinarian cannot upload a logo", async () => {
    const res = await request(app)
      .post(`${BASE}/logo`)
      .set("Authorization", `Bearer ${vetToken}`)
      .attach("file", FAKE_PNG, {
        filename: "logo.png",
        contentType: "image/png",
      });
    expect(res.status).toBe(403);
  });

  test("returns 401 for unauthenticated request", async () => {
    const res = await request(app)
      .post(`${BASE}/logo`)
      .attach("file", FAKE_PNG, {
        filename: "logo.png",
        contentType: "image/png",
      });
    expect(res.status).toBe(401);
  });
});
