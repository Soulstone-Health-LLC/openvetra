import request from "supertest";
import app from "../app.js";
import { createUserInDB } from "./setup.js";

const BASE = "/api/v1/patients";
const USERS = "/api/v1/users";
const CLIENTS = "/api/v1/clients";
const LOCATIONS = "/api/v1/locations";
const APPOINTMENTS = "/api/v1/appointments";
const VISITS = "/api/v1/visits";
const VACCINATIONS = "/api/v1/vaccinations";
const PRESCRIPTIONS = "/api/v1/prescriptions";
const DIAGNOSES = "/api/v1/diagnoses";
const LAB_ORDERS = "/api/v1/lab-orders";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const seedAndAuth = async (email, role, password = "Password123!") => {
  await createUserInDB(email, password, role);
  const res = await request(app)
    .post(`${USERS}/auth`)
    .send({ email, password });
  return res.headers["set-cookie"]?.[0]?.match(/jwt=([^;]+)/)?.[1];
};

const createClient = async (token) => {
  const res = await request(app)
    .post(CLIENTS)
    .set("Authorization", `Bearer ${token}`)
    .send({
      first_name: "Test",
      last_name: "Owner",
      email: "test.owner@example.com",
      phone: "5550000001",
    });
  return res.body._id;
};

const validPatient = (clientId) => ({
  name: "Buddy",
  species: "canine",
  primary_client_id: clientId,
});

const createPatient = (token, data) =>
  request(app).post(BASE).set("Authorization", `Bearer ${token}`).send(data);

// ─── POST / — create patient ──────────────────────────────────────────────────

describe("POST /api/v1/patients/", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let receptionistToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("create.pt.admin@example.com", "admin");
    vetToken = await seedAndAuth("create.pt.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("create.pt.vt@example.com", "vet tech");
    receptionistToken = await seedAndAuth(
      "create.pt.rec@example.com",
      "receptionist",
    );
    clientId = await createClient(adminToken);
  });

  it("returns 201 and creates a patient for admin", async () => {
    const res = await createPatient(adminToken, validPatient(clientId));

    expect(res.status).toBe(201);
    expect(res.body.name).toBe("Buddy");
    expect(res.body.species).toBe("canine");
    expect(res.body.is_active).toBe(true);
    expect(res.body.is_deceased).toBe(false);
    expect(res.body.is_altered).toBe(false);
  });

  it("returns 201 for veterinarian", async () => {
    const res = await createPatient(vetToken, {
      ...validPatient(clientId),
      name: "VetBuddy",
    });

    expect(res.status).toBe(201);
  });

  it("returns 201 for vet tech", async () => {
    const res = await createPatient(vetTechToken, {
      ...validPatient(clientId),
      name: "TechBuddy",
    });

    expect(res.status).toBe(201);
  });

  it("accepts all optional fields", async () => {
    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "FullBuddy",
      breed: "Labrador Retriever",
      sex: "male",
      is_altered: true,
      approximate_age: "3 years",
      color: "Yellow",
      notes: "Friendly dog",
    });

    expect(res.status).toBe(201);
    expect(res.body.breed).toBe("Labrador Retriever");
    expect(res.body.sex).toBe("male");
    expect(res.body.is_altered).toBe(true);
    expect(res.body.color).toBe("Yellow");
  });

  it("accepts all three sex values", async () => {
    for (const [i, sex] of ["male", "female", "unknown"].entries()) {
      const res = await createPatient(adminToken, {
        ...validPatient(clientId),
        name: `SexTest${i}`,
        sex,
      });

      expect(res.status).toBe(201);
      expect(res.body.sex).toBe(sex);
    }
  });

  it("accepts a microchip number", async () => {
    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "ChippedBuddy",
      microchip_number: "9876543210",
    });

    expect(res.status).toBe(201);
    expect(res.body.microchip_number).toBe("9876543210");
  });

  it("returns 400 for duplicate microchip number", async () => {
    await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "Chip1",
      microchip_number: "1111111111",
    });

    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "Chip2",
      microchip_number: "1111111111",
    });

    expect(res.status).toBe(400);
  });

  it("allows multiple patients without a microchip number", async () => {
    const r1 = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "NoChip1",
    });
    const r2 = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "NoChip2",
    });

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
  });

  it("returns 400 for invalid species", async () => {
    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      species: "dragon",
    });

    expect(res.status).toBe(400);
  });

  it("returns 400 if name is missing", async () => {
    const { name: _omit, ...noName } = validPatient(clientId);
    const res = await createPatient(adminToken, noName);

    expect(res.status).toBe(400);
  });

  it("returns 400 if species is missing", async () => {
    const { species: _omit, ...noSpecies } = validPatient(clientId);
    const res = await createPatient(adminToken, noSpecies);

    expect(res.status).toBe(400);
  });

  it("returns 400 if primary_client_id is missing", async () => {
    const { primary_client_id: _omit, ...noClient } = validPatient(clientId);
    const res = await createPatient(adminToken, noClient);

    expect(res.status).toBe(400);
  });

  it("returns 403 for receptionist", async () => {
    const res = await createPatient(receptionistToken, validPatient(clientId));

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).post(BASE).send(validPatient(clientId));

    expect(res.status).toBe(401);
  });
});

// ─── GET / — list all patients ────────────────────────────────────────────────

describe("GET /api/v1/patients/", () => {
  let adminToken;
  let vetToken;
  let receptionistToken;
  let petOwnerToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("list.pt.admin@example.com", "admin");
    vetToken = await seedAndAuth("list.pt.vet@example.com", "veterinarian");
    receptionistToken = await seedAndAuth(
      "list.pt.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("list.pt.po@example.com", "pet owner");
    clientId = await createClient(adminToken);

    await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "Fluffy",
    });
    await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "Spot",
    });
  });

  it("returns 200 and array of patients for admin", async () => {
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

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(200);
  });

  it("results are sorted by name ascending", async () => {
    const res = await request(app)
      .get(BASE)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const names = res.body.data.map((p) => p.name);
    expect(names).toEqual([...names].sort());
  });

  it("returns 403 for pet owner", async () => {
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

// ─── GET /:id — get patient by ID ─────────────────────────────────────────────

describe("GET /api/v1/patients/:id", () => {
  let adminToken;
  let receptionistToken;
  let petOwnerToken;
  let patientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("getid.pt.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "getid.pt.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth("getid.pt.po@example.com", "pet owner");
    const clientId = await createClient(adminToken);

    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "Target",
    });
    patientId = res.body._id;
  });

  it("returns 200 and the patient for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(patientId);
    expect(res.body.name).toBe("Target");
  });

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/${patientId}`)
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
    const res = await request(app)
      .get(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${patientId}`);
    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id — update patient ────────────────────────────────────────────────

describe("PUT /api/v1/patients/:id", () => {
  let adminToken;
  let vetToken;
  let receptionistToken;
  let patientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("put.pt.admin@example.com", "admin");
    vetToken = await seedAndAuth("put.pt.vet@example.com", "veterinarian");
    receptionistToken = await seedAndAuth(
      "put.pt.rec@example.com",
      "receptionist",
    );
    const clientId = await createClient(adminToken);

    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "UpdateMe",
    });
    patientId = res.body._id;
  });

  it("returns 200 and updates fields for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated", breed: "Poodle", is_altered: true });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Updated");
    expect(res.body.breed).toBe("Poodle");
    expect(res.body.is_altered).toBe(true);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${vetToken}`)
      .send({ name: "VetUpdated" });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("VetUpdated");
  });

  it("does not change fields that are not sent", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ breed: "Beagle" });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("UpdateMe");
    expect(res.body.breed).toBe("Beagle");
  });

  it("clears notes when null is sent", async () => {
    await request(app)
      .put(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Some note" });

    const res = await request(app)
      .put(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: null });

    expect(res.status).toBe(200);
    expect(res.body.notes).toBeFalsy();
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Nobody" });

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`)
      .send({ name: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}`)
      .send({ name: "Nobody" });

    expect(res.status).toBe(401);
  });
});

// ─── PUT /:id/deceased ────────────────────────────────────────────────────────

describe("PUT /api/v1/patients/:id/deceased", () => {
  let adminToken;
  let vetToken;
  let vetTechToken;
  let patientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("dec.pt.admin@example.com", "admin");
    vetToken = await seedAndAuth("dec.pt.vet@example.com", "veterinarian");
    vetTechToken = await seedAndAuth("dec.pt.vt@example.com", "vet tech");
    const clientId = await createClient(adminToken);

    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "DeceasedMe",
    });
    patientId = res.body._id;
  });

  it("returns 200 and sets is_deceased to true for admin", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}/deceased`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.is_deceased).toBe(true);
    expect(res.body.deceased_date).toBeTruthy();
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}/deceased`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
    expect(res.body.is_deceased).toBe(true);
  });

  it("accepts an explicit deceased_date", async () => {
    const date = "2026-01-15T00:00:00.000Z";
    const res = await request(app)
      .put(`${BASE}/${patientId}/deceased`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ deceased_date: date });

    expect(res.status).toBe(200);
    expect(new Date(res.body.deceased_date).toISOString()).toBe(date);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .put(`${BASE}/000000000000000000000000/deceased`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for vet tech", async () => {
    const res = await request(app)
      .put(`${BASE}/${patientId}/deceased`)
      .set("Authorization", `Bearer ${vetTechToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).put(`${BASE}/${patientId}/deceased`);
    expect(res.status).toBe(401);
  });
});

// ─── GET /:id/timeline ────────────────────────────────────────────────────────

describe("GET /api/v1/patients/:id/timeline", () => {
  let adminToken;
  let vetToken;
  let receptionistToken;
  let patientId;
  let locationId;
  let appointmentId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("tl.pt.admin@example.com", "admin");
    vetToken = await seedAndAuth("tl.pt.vet@example.com", "veterinarian");
    receptionistToken = await seedAndAuth(
      "tl.pt.rec@example.com",
      "receptionist",
    );
    const clientId = await createClient(adminToken);

    const res = await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "TimelinePatient",
    });
    patientId = res.body._id;

    const locRes = await request(app)
      .post(LOCATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Timeline Clinic",
        address_line1: "1 Main St",
        city: "Anytown",
        state: "TX",
        zip_code: "75001",
      });
    locationId = locRes.body._id;

    const profileRes = await request(app)
      .get(`${USERS}/profile`)
      .set("Authorization", `Bearer ${adminToken}`);
    const providerId = profileRes.body._id;

    const apptRes = await request(app)
      .post(APPOINTMENTS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        client_id: clientId,
        location_id: locationId,
        provider_id: providerId,
        scheduled_at: new Date().toISOString(),
        appointment_type: "wellness",
      });
    appointmentId = apptRes.body._id;
  });

  it("returns 200 with timeline structure for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.patient_id).toBe(patientId);
    expect(Array.isArray(res.body.visits)).toBe(true);
    expect(Array.isArray(res.body.vaccinations)).toBe(true);
    expect(Array.isArray(res.body.prescriptions)).toBe(true);
    expect(Array.isArray(res.body.diagnoses)).toBe(true);
    expect(Array.isArray(res.body.lab_orders)).toBe(true);
    expect(Array.isArray(res.body.timeline)).toBe(true);
  });

  it("returns 200 for veterinarian", async () => {
    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${vetToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await request(app)
      .get(`${BASE}/000000000000000000000000/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/${patientId}/timeline`);
    expect(res.status).toBe(401);
  });

  it("populates visits when clinical records exist", async () => {
    await request(app)
      .post(VISITS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        location_id: locationId,
        appointment_id: appointmentId,
        visit_date: new Date().toISOString(),
        chief_complaint: "Check-up",
      });

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.visits.length).toBe(1);
    expect(res.body.visits[0].chief_complaint).toBe("Check-up");
  });

  it("populates vaccinations when clinical records exist", async () => {
    await request(app)
      .post(VACCINATIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        location_id: locationId,
        vaccine_name: "Rabies",
        administered_at: new Date().toISOString(),
      });

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.vaccinations.length).toBe(1);
    expect(res.body.vaccinations[0].vaccine_name).toBe("Rabies");
  });

  it("populates prescriptions when clinical records exist", async () => {
    await request(app)
      .post(PRESCRIPTIONS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        location_id: locationId,
        medication_name: "Amoxicillin",
        dosage: "10 mg/kg",
        frequency: "twice daily",
        quantity: "14 tablets",
        start_date: new Date().toISOString(),
      });

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.prescriptions.length).toBe(1);
    expect(res.body.prescriptions[0].medication_name).toBe("Amoxicillin");
  });

  it("populates diagnoses when clinical records exist", async () => {
    await request(app)
      .post(DIAGNOSES)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        description: "Upper respiratory infection",
        diagnosed_at: new Date().toISOString(),
      });

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.diagnoses.length).toBe(1);
    expect(res.body.diagnoses[0].description).toBe(
      "Upper respiratory infection",
    );
  });

  it("populates lab_orders when clinical records exist", async () => {
    await request(app)
      .post(LAB_ORDERS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: patientId,
        location_id: locationId,
        test_name: "CBC",
        result_value: "Normal",
        collected_at: new Date().toISOString(),
      });

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.lab_orders.length).toBe(1);
    expect(res.body.lab_orders[0].test_name).toBe("CBC");
  });

  it("merged timeline includes all record types and is sorted newest-first", async () => {
    const t1 = new Date("2026-01-01T10:00:00Z").toISOString();
    const t2 = new Date("2026-02-01T10:00:00Z").toISOString();
    const t3 = new Date("2026-03-01T10:00:00Z").toISOString();

    await Promise.all([
      request(app)
        .post(VISITS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          appointment_id: appointmentId,
          visit_date: t1,
        }),
      request(app)
        .post(VACCINATIONS)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          location_id: locationId,
          vaccine_name: "FVRCP",
          administered_at: t3,
        }),
      request(app)
        .post(DIAGNOSES)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          patient_id: patientId,
          description: "Mild anemia",
          diagnosed_at: t2,
        }),
    ]);

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.timeline.length).toBe(3);
    // Should be newest first: t3, t2, t1
    expect(res.body.timeline[0].type).toBe("vaccination");
    expect(res.body.timeline[1].type).toBe("diagnosis");
    expect(res.body.timeline[2].type).toBe("visit");
    // Each entry has the expected shape
    res.body.timeline.forEach((entry) => {
      expect(entry).toHaveProperty("type");
      expect(entry).toHaveProperty("date");
      expect(entry).toHaveProperty("record");
    });
  });

  it("only returns records belonging to the requested patient", async () => {
    // Create a second patient and add records to it
    const clientId2 = await createClient(adminToken);
    const other = await createPatient(adminToken, {
      ...validPatient(clientId2),
      name: "OtherPatient",
    });
    await request(app)
      .post(VISITS)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patient_id: other.body._id,
        location_id: locationId,
        appointment_id: appointmentId,
        visit_date: new Date().toISOString(),
      });

    const res = await request(app)
      .get(`${BASE}/${patientId}/timeline`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.body.visits.length).toBe(0);
    expect(res.body.timeline.length).toBe(0);
  });
});

// ─── GET /client/:clientId — list patients by client ─────────────────────────

describe("GET /api/v1/patients/client/:clientId", () => {
  let adminToken;
  let receptionistToken;
  let petOwnerToken;
  let clientId;

  beforeEach(async () => {
    adminToken = await seedAndAuth("byclient.pt.admin@example.com", "admin");
    receptionistToken = await seedAndAuth(
      "byclient.pt.rec@example.com",
      "receptionist",
    );
    petOwnerToken = await seedAndAuth(
      "byclient.pt.po@example.com",
      "pet owner",
    );
    clientId = await createClient(adminToken);

    await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "PetA",
    });
    await createPatient(adminToken, {
      ...validPatient(clientId),
      name: "PetB",
      species: "feline",
    });
  });

  it("returns 200 and patients for that client for admin", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    expect(res.body.every((p) => p.primary_client_id === clientId)).toBe(true);
  });

  it("returns empty array for a client with no patients", async () => {
    const otherId = await createClient(adminToken);

    const res = await request(app)
      .get(`${BASE}/client/${otherId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 200 for receptionist", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${receptionistToken}`);

    expect(res.status).toBe(200);
  });

  it("returns 403 for pet owner", async () => {
    const res = await request(app)
      .get(`${BASE}/client/${clientId}`)
      .set("Authorization", `Bearer ${petOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get(`${BASE}/client/${clientId}`);
    expect(res.status).toBe(401);
  });
});
