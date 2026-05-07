import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/documents";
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
    vetToken,
    vetTechToken,
    receptionistToken,
    petOwnerToken,
  ] = await Promise.all([
    seedAndAuth("doc.admin@test.com", "admin"),
    seedAndAuth("doc.super@test.com", "super user"),
    seedAndAuth("doc.vet@test.com", "veterinarian"),
    seedAndAuth("doc.tech@test.com", "vet tech"),
    seedAndAuth("doc.rec@test.com", "receptionist"),
    seedAndAuth("doc.po@test.com", "pet owner"),
  ]);
  return {
    adminToken,
    superUserToken,
    vetToken,
    vetTechToken,
    receptionistToken,
    petOwnerToken,
  };
};

const seedFixtures = async (adminToken) => {
  const locationRes = await request(app)
    .post(LOCATIONS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Doc Clinic",
      address_line1: "1 Archive Ave",
      city: "Filesville",
      state: "CA",
      zip_code: "90001",
    });
  const locationId = locationRes.body._id;

  const clientRes = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Doc",
      last_name: "Owner",
      email: "doc.owner@test.com",
      phone: "5550003001",
    });
  const clientId = clientRes.body._id;

  const clientRes2 = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      first_name: "Other",
      last_name: "Client",
      email: "other.doc.client@test.com",
      phone: "5550003002",
    });
  const clientId2 = clientRes2.body._id;

  const patientRes = await request(app)
    .post(PATIENTS)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: "Archie", species: "canine", primary_client_id: clientId });
  const patientId = patientRes.body._id;

  return { locationId, clientId, clientId2, patientId };
};

// Fake file buffers used as upload payloads in tests
const FAKE_PDF = Buffer.from("%PDF-1.4 fake content");
const FAKE_PNG = Buffer.from("\x89PNG\r\n\x1a\n fake content");

// Build a multipart document creation request
const createDoc = (token, fields = {}, fileOpts = {}) => {
  const {
    file = FAKE_PDF,
    filename = "consent.pdf",
    contentType = "application/pdf",
  } = fileOpts;

  let req = request(app).post(BASE).set("Authorization", `Bearer ${token}`);

  // Attach form fields (skip undefined values)
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) {
      req = req.field(key, String(value));
    }
  }

  if (file !== false) {
    req = req.attach("file", file, { filename, contentType });
  }

  return req;
};

// ─── POST /api/v1/documents ───────────────────────────────────────────────────

describe("POST /api/v1/documents", () => {
  let adminToken,
    superUserToken,
    vetToken,
    vetTechToken,
    receptionistToken,
    petOwnerToken;
  let locationId, clientId, patientId;

  beforeEach(async () => {
    ({
      adminToken,
      superUserToken,
      vetToken,
      vetTechToken,
      receptionistToken,
      petOwnerToken,
    } = await seedRoles());
    ({ locationId, clientId, patientId } = await seedFixtures(adminToken));
  });

  test("admin can create a document with patient_id", async () => {
    const res = await createDoc(adminToken, {
      location_id: locationId,
      patient_id: patientId,
      category: "consent form",
    });
    expect(res.status).toBe(201);
    expect(res.body.patient_id).toBe(patientId);
    expect(res.body.file_name).toBe("consent.pdf");
    expect(res.body.file_type).toBe("application/pdf");
    expect(res.body.file_url).toMatch(/^\/uploads\/documents\//);
    expect(res.body.category).toBe("consent form");
  });

  test("admin can create a document with client_id only", async () => {
    const res = await createDoc(adminToken, {
      location_id: locationId,
      client_id: clientId,
    });
    expect(res.status).toBe(201);
    expect(res.body.client_id).toBe(clientId);
  });

  test("admin can create a document with both patient_id and client_id", async () => {
    const res = await createDoc(adminToken, {
      location_id: locationId,
      patient_id: patientId,
      client_id: clientId,
    });
    expect(res.status).toBe(201);
  });

  test("super user can create a document", async () => {
    const res = await createDoc(superUserToken, {
      location_id: locationId,
      client_id: clientId,
    });
    expect(res.status).toBe(201);
  });

  test("veterinarian can create a document", async () => {
    const res = await createDoc(vetToken, {
      location_id: locationId,
      patient_id: patientId,
    });
    expect(res.status).toBe(201);
  });

  test("vet tech can create a document", async () => {
    const res = await createDoc(vetTechToken, {
      location_id: locationId,
      patient_id: patientId,
    });
    expect(res.status).toBe(201);
  });

  test("receptionist can create a document", async () => {
    const res = await createDoc(receptionistToken, {
      location_id: locationId,
      client_id: clientId,
    });
    expect(res.status).toBe(201);
  });

  test("pet owner cannot create a document", async () => {
    const res = await createDoc(petOwnerToken, {
      location_id: locationId,
      client_id: clientId,
    });
    expect(res.status).toBe(403);
  });

  test("returns 400 when neither patient_id nor client_id is provided", async () => {
    const res = await createDoc(adminToken, { location_id: locationId });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/patient_id or client_id/i);
  });

  test("returns 400 when no file is attached", async () => {
    const res = await createDoc(
      adminToken,
      { location_id: locationId, client_id: clientId },
      { file: false },
    );
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/file is required/i);
  });

  test("returns 400 when an unsupported file type is uploaded", async () => {
    const res = await createDoc(
      adminToken,
      { location_id: locationId, client_id: clientId },
      {
        file: Buffer.from("fake gif"),
        filename: "image.gif",
        contentType: "image/gif",
      },
    );
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/PDF, JPEG, and PNG/i);
  });

  test("accepts PNG files", async () => {
    const res = await createDoc(
      adminToken,
      { location_id: locationId, client_id: clientId },
      { file: FAKE_PNG, filename: "photo.png", contentType: "image/png" },
    );
    expect(res.status).toBe(201);
    expect(res.body.file_type).toBe("image/png");
  });

  test("returns 400 when category is not a valid enum value", async () => {
    const res = await createDoc(adminToken, {
      location_id: locationId,
      client_id: clientId,
      category: "mystery file",
    });
    expect(res.status).toBe(400);
  });

  test("returns 400 when location_id is missing", async () => {
    const res = await createDoc(adminToken, { client_id: clientId });
    expect(res.status).toBe(400);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .post(BASE)
      .field("location_id", locationId)
      .field("client_id", clientId)
      .attach("file", FAKE_PDF, {
        filename: "consent.pdf",
        contentType: "application/pdf",
      });
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/documents ────────────────────────────────────────────────────

describe("GET /api/v1/documents", () => {
  let adminToken, vetToken, receptionistToken, petOwnerToken;
  let locationId, clientId, patientId;

  beforeEach(async () => {
    ({ adminToken, vetToken, receptionistToken, petOwnerToken } =
      await seedRoles());
    ({ locationId, clientId, patientId } = await seedFixtures(adminToken));

    // Seed two documents for filtering tests
    await Promise.all([
      createDoc(adminToken, {
        location_id: locationId,
        client_id: clientId,
        category: "consent form",
      }),
      createDoc(
        adminToken,
        {
          location_id: locationId,
          patient_id: patientId,
          category: "lab report",
        },
        { filename: "labs.pdf" },
      ),
    ]);
  });

  test("admin can list all documents", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
  });

  test("veterinarian can list documents", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
  });

  test("receptionist cannot list all documents", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });

  test("pet owner cannot list all documents", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${petOwnerToken}`);
    expect(res.status).toBe(403);
  });

  test("can filter documents by category", async () => {
    const res = await request(app)
      .get(`${BASE}?category=consent form`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].category).toBe("consent form");
  });

  test("can filter documents by patient_id", async () => {
    const res = await request(app)
      .get(`${BASE}?patient_id=${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].patient_id).toBe(patientId);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/documents/:id ────────────────────────────────────────────────

describe("GET /api/v1/documents/:id", () => {
  let adminToken, receptionistToken, petOwnerToken;
  let locationId, clientId, documentId;

  beforeEach(async () => {
    ({ adminToken, receptionistToken, petOwnerToken } = await seedRoles());
    ({ locationId, clientId } = await seedFixtures(adminToken));

    const res = await createDoc(adminToken, {
      location_id: locationId,
      client_id: clientId,
    });
    documentId = res.body._id;
  });

  test("admin can retrieve a document by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(documentId);
    expect(res.body.file_name).toBe("consent.pdf");
    expect(res.body.file_url).toMatch(/^\/uploads\/documents\//);
  });

  test("receptionist can retrieve a document by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(200);
  });

  test("pet owner cannot retrieve a document by ID", async () => {
    const res = await request(app)
      .get(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);
    expect(res.status).toBe(403);
  });

  test("returns 404 for a non-existent document ID", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .get(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/${documentId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /api/v1/documents/:id ────────────────────────────────────────────────

describe("PUT /api/v1/documents/:id", () => {
  let adminToken, vetToken, receptionistToken, petOwnerToken;
  let locationId, clientId, patientId, documentId, originalFileUrl;

  beforeEach(async () => {
    ({ adminToken, vetToken, receptionistToken, petOwnerToken } =
      await seedRoles());
    ({ locationId, clientId, patientId } = await seedFixtures(adminToken));

    const res = await createDoc(adminToken, {
      location_id: locationId,
      client_id: clientId,
      patient_id: patientId,
    });
    documentId = res.body._id;
    originalFileUrl = res.body.file_url;
  });

  test("admin can update category, notes, and file_name", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        category: "lab report",
        notes: "Updated notes",
        file_name: "labs.pdf",
      });
    expect(res.status).toBe(200);
    expect(res.body.category).toBe("lab report");
    expect(res.body.notes).toBe("Updated notes");
    expect(res.body.file_name).toBe("labs.pdf");
  });

  test("veterinarian can update a document", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ notes: "Vet's annotation" });
    expect(res.status).toBe(200);
    expect(res.body.notes).toBe("Vet's annotation");
  });

  test("receptionist cannot update a document", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ notes: "Receptionist note" });
    expect(res.status).toBe(403);
  });

  test("pet owner cannot update a document", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`)
      .send({ notes: "Owner note" });
    expect(res.status).toBe(403);
  });

  test("file_url is not patchable via PUT", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ file_url: "https://storage.example.com/new-location.pdf" });
    expect(res.status).toBe(200);
    expect(res.body.file_url).toBe(originalFileUrl);
  });

  test("returns 400 when updating with an invalid category", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ category: "not-a-category" });
    expect(res.status).toBe(400);
  });

  test("returns 404 for a non-existent document ID", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .put(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Ghost note" });
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .put(`${BASE}/${documentId}`)
      .send({ notes: "Sneaky note" });
    expect(res.status).toBe(401);
  });
});

// ─── DELETE /api/v1/documents/:id ─────────────────────────────────────────────

describe("DELETE /api/v1/documents/:id", () => {
  let adminToken, vetToken, receptionistToken, petOwnerToken;
  let locationId, clientId, documentId;

  beforeEach(async () => {
    ({ adminToken, vetToken, receptionistToken, petOwnerToken } =
      await seedRoles());
    ({ locationId, clientId } = await seedFixtures(adminToken));

    const res = await createDoc(adminToken, {
      location_id: locationId,
      client_id: clientId,
    });
    documentId = res.body._id;
  });

  test("admin can delete a document", async () => {
    const res = await request(app)
      .delete(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  test("document is no longer accessible after deletion", async () => {
    await request(app)
      .delete(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    const res = await request(app)
      .get(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("veterinarian cannot delete a document", async () => {
    const res = await request(app)
      .delete(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${vetToken}`);
    expect(res.status).toBe(403);
  });

  test("receptionist cannot delete a document", async () => {
    const res = await request(app)
      .delete(`${BASE}/${documentId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);
    expect(res.status).toBe(403);
  });

  test("returns 404 for a non-existent document ID", async () => {
    const fakeId = "000000000000000000000001";
    const res = await request(app)
      .delete(`${BASE}/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).delete(`${BASE}/${documentId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/documents/patient/:patientId ─────────────────────────────────

describe("GET /api/v1/documents/patient/:patientId", () => {
  let adminToken, petOwnerToken;
  let locationId, clientId, patientId;

  beforeEach(async () => {
    ({ adminToken, petOwnerToken } = await seedRoles());
    ({ locationId, clientId, patientId } = await seedFixtures(adminToken));

    // Two documents for this patient, one client-only document
    await createDoc(
      adminToken,
      {
        location_id: locationId,
        patient_id: patientId,
        category: "lab report",
      },
      { filename: "labs.pdf" },
    );
    await createDoc(
      adminToken,
      { location_id: locationId, patient_id: patientId, category: "imaging" },
      { filename: "xray.pdf" },
    );
    await createDoc(adminToken, {
      location_id: locationId,
      client_id: clientId,
    });
  });

  test("admin can list documents by patient", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    res.body.forEach((d) => expect(d.patient_id).toBe(patientId));
  });

  test("pet owner can list documents by patient (Private route)", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
  });

  test("can filter by category within patient documents", async () => {
    const res = await request(app)
      .get(`${BASE}/patient/${patientId}?category=imaging`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].category).toBe("imaging");
  });

  test("returns empty array when patient has no documents", async () => {
    const fakeId = "000000000000000000000002";
    const res = await request(app)
      .get(`${BASE}/patient/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/patient/${patientId}`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /api/v1/documents/client/:clientId ───────────────────────────────────

describe("GET /api/v1/documents/client/:clientId", () => {
  let adminToken, petOwnerToken;
  let locationId, clientId, clientId2, patientId;

  beforeEach(async () => {
    ({ adminToken, petOwnerToken } = await seedRoles());
    ({ locationId, clientId, clientId2, patientId } =
      await seedFixtures(adminToken));

    // Two documents for client1, one for client2
    await createDoc(
      adminToken,
      {
        location_id: locationId,
        client_id: clientId,
        category: "consent form",
      },
      { filename: "consent1.pdf" },
    );
    await createDoc(
      adminToken,
      { location_id: locationId, client_id: clientId, category: "referral" },
      { filename: "referral.pdf" },
    );
    await createDoc(
      adminToken,
      { location_id: locationId, client_id: clientId2 },
      { filename: "other-client.pdf" },
    );
  });

  test("admin can list documents by client", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    res.body.forEach((d) => expect(d.client_id).toBe(clientId));
  });

  test("pet owner can list documents by client (Private route)", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
  });

  test("can filter by category within client documents", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}?category=referral`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].category).toBe("referral");
  });

  test("returns empty array when client has no documents", async () => {
    const fakeId = "000000000000000000000003";
    const res = await request(app)
      .get(`${BASE}/client/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  test("unauthenticated request returns 401", async () => {
    const res = await request(app).get(`${BASE}/client/${clientId}`);
    expect(res.status).toBe(401);
  });
});
