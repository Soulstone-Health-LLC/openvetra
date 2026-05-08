/**
 * Demo seed script — creates the admin user + a focused set of demo data
 * (8 clients, 11 patients, full clinical history, today's schedule).
 * Usage: npm run seed:demo  (or: make seed-demo)
 *
 * For large-scale performance testing use seed.js / make seed instead.
 *
 * Reads from environment:
 *   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME, ADMIN_LAST_NAME
 *
 * The script is idempotent: re-running it will skip already-existing records
 * where a natural unique key exists (email, code+type, microchip, etc.) and
 * only insert the ones that are missing.
 */

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import User from "../models/userModel.js";
import Person from "../models/personModel.js";
import Location from "../models/locationModel.js";
import Client from "../models/clientModel.js";
import Patient from "../models/patientModel.js";
import Appointment from "../models/appointmentModel.js";
import Visit from "../models/visitModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Prescription from "../models/prescriptionModel.js";
import Diagnosis from "../models/diagnosisModel.js";
import LabOrder from "../models/labOrderModel.js";
import ServiceItem from "../models/serviceItemModel.js";
import Charge from "../models/chargeModel.js";
import Payment from "../models/paymentModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import CodeCatalog from "../models/codeCatalogModel.js";
import PracticeSettings from "../models/practiceSettingsModel.js";

dotenv.config({ path: "./.env" });

// ─── ENV ──────────────────────────────────────────────────────────────────────
const {
  MONGO_HOST,
  MONGO_USERNAME,
  MONGO_PASSWORD,
  MONGO_DATABASE,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ADMIN_FIRST_NAME = "Admin",
  ADMIN_LAST_NAME = "User",
} = process.env;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error(
    "ADMIN_EMAIL and ADMIN_PASSWORD must be set in the environment.",
  );
  process.exit(1);
}

const MONGO_URI = `mongodb://${MONGO_USERNAME}:${MONGO_PASSWORD}@${MONGO_HOST}/${MONGO_DATABASE}?authSource=admin`;
const BCRYPT_ROUNDS = 10;

const ROLE_MAP = {
  admin: { app_role: "admin", staff_role: null },
  "super user": { app_role: "admin", staff_role: "office staff" },
  veterinarian: { app_role: "staff", staff_role: "veterinarian" },
  "vet tech": { app_role: "staff", staff_role: "vet tech" },
  receptionist: { app_role: "staff", staff_role: "office staff" },
  "pet owner": { app_role: "pet_owner", staff_role: null },
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────

/** Create a user + person record, skip if email already exists. */
async function upsertUser(
  { email, password, role, firstName, lastName, suffix },
  changedById,
) {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const { app_role, staff_role } = ROLE_MAP[role] ?? {
    app_role: role,
    staff_role: null,
  };
  const user = new User({
    email,
    password_hash,
    is_active: true,
    app_role,
  });
  user._changedBy = changedById ?? null;
  try {
    await user.save();
  } catch (err) {
    // E11000 — bootstrapAdmin beat the seed to creating this user (race on startup)
    if (err.code === 11000) {
      const found = await User.findOne({ email });
      console.log(`  – user  ${email}  [already bootstrapped, skipped]`);
      return found;
    }
    throw err;
  }
  await Person.create({
    user_id: user._id,
    first_name: firstName,
    last_name: lastName,
    suffix: suffix ?? undefined,
    staff_role: staff_role ?? undefined,
    is_active: true,
  });
  console.log(`  ✓ user  ${email}  [${role}]`);
  return user;
}

/** Days offset from today. */
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
try {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB\n");

  // ── 1. PRACTICE SETTINGS ────────────────────────────────────────────────────
  console.log("── Practice Settings ──");
  const existingSettings = await PracticeSettings.findOne();
  if (!existingSettings) {
    await PracticeSettings.create({
      practice_name: "Greenfield Veterinary Clinic",
      address1: "1200 Oak Street",
      address2: "Suite 100",
      city: "Greenfield",
      state: "IL",
      zipcode: "62701",
      phone: "(217) 555-0198",
      email: "info@greenfieldvet.example.com",
      website: "https://greenfieldvet.example.com",
    });
    console.log("  ✓ practice settings created");
  } else {
    console.log("  – practice settings already exist");
  }

  // ── 2. ADMIN USER ────────────────────────────────────────────────────────────
  console.log("\n── Admin User ──");
  const admin = await upsertUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    role: "admin",
    firstName: ADMIN_FIRST_NAME,
    lastName: ADMIN_LAST_NAME,
  });

  // ── 3. STAFF USERS ───────────────────────────────────────────────────────────
  console.log("\n── Staff Users ──");
  const vet1 = await upsertUser(
    {
      email: "dr.chen@greenfield.vet",
      password: "Greenfield2026!",
      role: "veterinarian",
      firstName: "Sarah",
      lastName: "Chen",
      suffix: "DVM",
    },
    admin._id,
  );

  const vet2 = await upsertUser(
    {
      email: "dr.patel@greenfield.vet",
      password: "Greenfield2026!",
      role: "veterinarian",
      firstName: "Raj",
      lastName: "Patel",
      suffix: "VMD",
    },
    admin._id,
  );

  const tech1 = await upsertUser(
    {
      email: "jessica.torres@greenfield.vet",
      password: "Greenfield2026!",
      role: "vet tech",
      firstName: "Jessica",
      lastName: "Torres",
      suffix: "CVT",
    },
    admin._id,
  );

  // tech1 is defined but only used to ensure the user exists
  void tech1;

  await upsertUser(
    {
      email: "marcus.johnson@greenfield.vet",
      password: "Greenfield2026!",
      role: "vet tech",
      firstName: "Marcus",
      lastName: "Johnson",
    },
    admin._id,
  );

  const receptionist = await upsertUser(
    {
      email: "linda.kim@greenfield.vet",
      password: "Greenfield2026!",
      role: "receptionist",
      firstName: "Linda",
      lastName: "Kim",
    },
    admin._id,
  );

  await upsertUser(
    {
      email: "ops@greenfield.vet",
      password: "Greenfield2026!",
      role: "super user",
      firstName: "Dana",
      lastName: "Brooks",
    },
    admin._id,
  );

  // ── 4. LOCATION ──────────────────────────────────────────────────────────────
  console.log("\n── Locations ──");
  let location = await Location.findOne({
    name: "Greenfield Veterinary Clinic",
  });
  if (!location) {
    location = await Location.create({
      name: "Greenfield Veterinary Clinic",
      address_line1: "1420 Oak Street",
      city: "Springfield",
      state: "IL",
      zip_code: "62701",
      phone: "(217) 555-0142",
      email: "info@greenfield.vet",
      is_active: true,
      created_by: admin._id,
    });
    console.log("  ✓ location created");
  } else {
    console.log("  – location already exists");
  }

  let location2 = await Location.findOne({ name: "Greenfield West Branch" });
  if (!location2) {
    location2 = await Location.create({
      name: "Greenfield West Branch",
      address_line1: "800 Elm Avenue",
      address_line2: "Suite 12",
      city: "Springfield",
      state: "IL",
      zip_code: "62704",
      phone: "(217) 555-0198",
      email: "west@greenfield.vet",
      is_active: true,
      created_by: admin._id,
    });
    console.log("  ✓ second location created");
  } else {
    console.log("  – second location already exists");
  }

  // location2 is seeded but not yet used in other records
  void location2;

  // ── 5. CODE CATALOG ──────────────────────────────────────────────────────────
  console.log("\n── Code Catalog ──");
  const catalogEntries = [
    // Diagnoses
    {
      code_type: "diagnosis",
      code: "VD-001",
      description: "Otitis externa (ear infection)",
    },
    {
      code_type: "diagnosis",
      code: "VD-002",
      description: "Dental disease - grade 2",
    },
    {
      code_type: "diagnosis",
      code: "VD-003",
      description: "Skin allergy / atopic dermatitis",
    },
    {
      code_type: "diagnosis",
      code: "VD-004",
      description: "Urinary tract infection",
    },
    { code_type: "diagnosis", code: "VD-005", description: "Hip dysplasia" },
    {
      code_type: "diagnosis",
      code: "VD-006",
      description: "Hyperthyroidism (feline)",
    },
    {
      code_type: "diagnosis",
      code: "VD-007",
      description: "Diabetes mellitus",
    },
    {
      code_type: "diagnosis",
      code: "VD-008",
      description: "Upper respiratory infection",
    },
    // Services
    {
      code_type: "service",
      code: "SVC-001",
      description: "Annual wellness exam",
      amount: 65.0,
    },
    {
      code_type: "service",
      code: "SVC-002",
      description: "Office visit - sick",
      amount: 75.0,
    },
    {
      code_type: "service",
      code: "SVC-003",
      description: "Dental cleaning (prophylaxis)",
      amount: 225.0,
    },
    {
      code_type: "service",
      code: "SVC-004",
      description: "Ear cytology",
      amount: 45.0,
    },
    {
      code_type: "service",
      code: "SVC-005",
      description: "Urinalysis",
      amount: 55.0,
    },
    {
      code_type: "service",
      code: "SVC-006",
      description: "Complete blood count (CBC)",
      amount: 85.0,
    },
    {
      code_type: "service",
      code: "SVC-007",
      description: "Blood chemistry panel",
      amount: 120.0,
    },
    {
      code_type: "service",
      code: "SVC-008",
      description: "Radiograph - 2 views",
      amount: 150.0,
    },
    {
      code_type: "service",
      code: "SVC-009",
      description: "Microchip implantation",
      amount: 45.0,
    },
    {
      code_type: "service",
      code: "SVC-010",
      description: "Nail trim",
      amount: 18.0,
    },
    // Vaccines
    {
      code_type: "vaccine",
      code: "VAC-001",
      description: "Rabies (1 year)",
      amount: 28.0,
      vaccine_manufacturer: "Merck Animal Health",
      due_interval_days: 365,
    },
    {
      code_type: "vaccine",
      code: "VAC-002",
      description: "DA2PP (distemper combo)",
      amount: 32.0,
      vaccine_manufacturer: "Zoetis",
      due_interval_days: 365,
    },
    {
      code_type: "vaccine",
      code: "VAC-003",
      description: "Bordetella (kennel cough)",
      amount: 28.0,
      vaccine_manufacturer: "Zoetis",
      due_interval_days: 180,
    },
    {
      code_type: "vaccine",
      code: "VAC-004",
      description: "Leptospirosis",
      amount: 30.0,
      vaccine_manufacturer: "Merck Animal Health",
      due_interval_days: 365,
    },
    {
      code_type: "vaccine",
      code: "VAC-005",
      description: "FVRCP (feline distemper combo)",
      amount: 30.0,
      vaccine_manufacturer: "Zoetis",
      due_interval_days: 365,
    },
    {
      code_type: "vaccine",
      code: "VAC-006",
      description: "FeLV (feline leukemia)",
      amount: 32.0,
      vaccine_manufacturer: "Zoetis",
      due_interval_days: 365,
    },
    // Lab tests
    {
      code_type: "lab-test",
      code: "LAB-001",
      description: "Heartworm antigen test",
      amount: 38.0,
    },
    {
      code_type: "lab-test",
      code: "LAB-002",
      description: "Feline leukemia / FIV combo",
      amount: 42.0,
    },
    {
      code_type: "lab-test",
      code: "LAB-003",
      description: "T4 (thyroid) panel",
      amount: 65.0,
    },
    {
      code_type: "lab-test",
      code: "LAB-004",
      description: "Fecal float (parasite screen)",
      amount: 35.0,
    },
    {
      code_type: "lab-test",
      code: "LAB-005",
      description: "Blood glucose",
      amount: 25.0,
    },
    // Medications
    {
      code_type: "medication",
      code: "MED-001",
      description: "Amoxicillin 250 mg (30 tabs)",
      amount: 24.0,
      default_dosage: "10 mg/kg",
      default_frequency: "twice daily",
      default_route: "oral",
      default_quantity: "30 tablets",
      default_duration_days: 14,
      default_refills: 0,
    },
    {
      code_type: "medication",
      code: "MED-002",
      description: "Otomax ear ointment 7.5g",
      amount: 38.0,
      default_dosage: "4 drops per ear",
      default_frequency: "twice daily",
      default_route: "otic",
      default_quantity: "1 tube",
      default_duration_days: 10,
      default_refills: 0,
    },
    {
      code_type: "medication",
      code: "MED-003",
      description: "Apoquel (oclacitinib) 16 mg (30 tabs)",
      amount: 95.0,
      default_dosage: "0.4–0.6 mg/kg",
      default_frequency: "once daily",
      default_route: "oral",
      default_quantity: "30 tablets",
      default_duration_days: 30,
      default_refills: 2,
    },
    {
      code_type: "medication",
      code: "MED-004",
      description: "Methimazole 5 mg (60 tabs)",
      amount: 42.0,
      default_dosage: "5 mg",
      default_frequency: "twice daily",
      default_route: "oral",
      default_quantity: "60 tablets",
      default_duration_days: 30,
      default_refills: 5,
    },
    {
      code_type: "medication",
      code: "MED-005",
      description: "Vetprofen (carprofen) 75 mg (30 tabs)",
      amount: 55.0,
      default_dosage: "2.2 mg/kg",
      default_frequency: "once daily",
      default_route: "oral",
      default_quantity: "30 tablets",
      default_duration_days: 30,
      default_refills: 1,
    },
    {
      code_type: "medication",
      code: "MED-006",
      description: "Insulin (vetsulin) 40 IU/mL 10mL vial",
      amount: 78.0,
      default_dosage: "0.25–0.5 IU/kg",
      default_frequency: "twice daily",
      default_route: "injectable",
      default_quantity: "1 vial",
      default_duration_days: 30,
      default_refills: 5,
    },
  ];

  const TYPE_DEFAULT_KEYS = [
    "vaccine_manufacturer",
    "due_interval_days",
    "default_dosage",
    "default_frequency",
    "default_route",
    "default_quantity",
    "default_duration_days",
    "default_refills",
  ];

  let catalogInserted = 0;
  let catalogUpdated = 0;
  for (const entry of catalogEntries) {
    const exists = await CodeCatalog.findOne({
      code: entry.code,
      code_type: entry.code_type,
    });
    if (!exists) {
      await CodeCatalog.create({
        ...entry,
        is_active: true,
        created_by: admin._id,
      });
      catalogInserted++;
    } else {
      // Re-apply type-specific defaults every run so new fields are synced
      const typeDefaults = Object.fromEntries(
        TYPE_DEFAULT_KEYS.filter((k) => entry[k] !== undefined).map((k) => [
          k,
          entry[k],
        ]),
      );
      if (Object.keys(typeDefaults).length) {
        await CodeCatalog.findByIdAndUpdate(exists._id, {
          $set: typeDefaults,
        });
        catalogUpdated++;
      }
    }
  }
  console.log(
    `  ✓ ${catalogInserted} code catalog entries inserted, ${catalogUpdated} updated (${catalogEntries.length - catalogInserted - catalogUpdated} unchanged)`,
  );

  // ── 6. CLIENTS ───────────────────────────────────────────────────────────────
  console.log("\n── Clients ──");

  // Pet-owner portal users
  const portalUser1 = await upsertUser(
    {
      email: "margaret.hayes@example.com",
      password: "PetOwner2026!",
      role: "pet owner",
      firstName: "Margaret",
      lastName: "Hayes",
    },
    admin._id,
  );
  const portalUser2 = await upsertUser(
    {
      email: "carlos.reyes@example.com",
      password: "PetOwner2026!",
      role: "pet owner",
      firstName: "Carlos",
      lastName: "Reyes",
    },
    admin._id,
  );
  const portalUser3 = await upsertUser(
    {
      email: "amy.nguyen@example.com",
      password: "PetOwner2026!",
      role: "pet owner",
      firstName: "Amy",
      lastName: "Nguyen",
    },
    admin._id,
  );
  const portalUser4 = await upsertUser(
    {
      email: "tom.bradley@example.com",
      password: "PetOwner2026!",
      role: "pet owner",
      firstName: "Tom",
      lastName: "Bradley",
    },
    admin._id,
  );
  const portalUser5 = await upsertUser(
    {
      email: "diane.foster@example.com",
      password: "PetOwner2026!",
      role: "pet owner",
      firstName: "Diane",
      lastName: "Foster",
    },
    admin._id,
  );

  async function upsertClient(data) {
    const existing = await Client.findOne({ email: data.email });
    if (existing) {
      console.log(`  – client ${data.email} already exists`);
      return existing;
    }
    const c = await Client.create({
      ...data,
      is_active: true,
      created_by: admin._id,
    });
    console.log(`  ✓ client  ${data.first_name} ${data.last_name}`);
    return c;
  }

  const client1 = await upsertClient({
    first_name: "Margaret",
    last_name: "Hayes",
    email: "margaret.hayes@example.com",
    phone: "(217) 555-0101",
    address_line1: "312 Maple Drive",
    city: "Springfield",
    state: "IL",
    zip_code: "62701",
    portal_user_id: portalUser1._id,
  });
  const client2 = await upsertClient({
    first_name: "Carlos",
    last_name: "Reyes",
    email: "carlos.reyes@example.com",
    phone: "(217) 555-0202",
    address_line1: "84 Birch Lane",
    city: "Springfield",
    state: "IL",
    zip_code: "62702",
    portal_user_id: portalUser2._id,
  });
  const client3 = await upsertClient({
    first_name: "Amy",
    last_name: "Nguyen",
    email: "amy.nguyen@example.com",
    phone: "(217) 555-0303",
    address_line1: "519 Willow Court",
    city: "Springfield",
    state: "IL",
    zip_code: "62703",
    portal_user_id: portalUser3._id,
  });
  const client4 = await upsertClient({
    first_name: "Tom",
    last_name: "Bradley",
    email: "tom.bradley@example.com",
    phone: "(217) 555-0404",
    address_line1: "27 Cedar Blvd",
    city: "Springfield",
    state: "IL",
    zip_code: "62701",
    portal_user_id: portalUser4._id,
  });
  const client5 = await upsertClient({
    first_name: "Diane",
    last_name: "Foster",
    email: "diane.foster@example.com",
    phone: "(217) 555-0505",
    address_line1: "1100 Spruce Street",
    city: "Springfield",
    state: "IL",
    zip_code: "62704",
    portal_user_id: portalUser5._id,
  });
  // Client with no portal account
  const client6 = await upsertClient({
    first_name: "Robert",
    last_name: "Simmons",
    email: "rsimmons@example.com",
    phone: "(217) 555-0606",
    address_line1: "22 Pine Road",
    city: "Springfield",
    state: "IL",
    zip_code: "62702",
  });
  // Priya Sharma (new client, no portal)
  const client7 = await upsertClient({
    first_name: "Priya",
    last_name: "Sharma",
    email: "priya.sharma@example.com",
    phone: "(217) 555-0707",
    address_line1: "45 Ash Court",
    city: "Springfield",
    state: "IL",
    zip_code: "62703",
  });
  // Derek Mills (new client, no portal)
  const client8 = await upsertClient({
    first_name: "Derek",
    last_name: "Mills",
    email: "derek.mills@example.com",
    phone: "(217) 555-0808",
    address_line1: "901 Hickory Lane",
    city: "Springfield",
    state: "IL",
    zip_code: "62704",
  });

  // ── 7. PATIENTS ──────────────────────────────────────────────────────────────
  console.log("\n── Patients ──");

  async function upsertPatient(data) {
    const query = data.microchip_number
      ? {
          $or: [
            { microchip_number: data.microchip_number },
            { name: data.name, primary_client_id: data.primary_client_id },
          ],
        }
      : { name: data.name, primary_client_id: data.primary_client_id };
    const existing = await Patient.findOne(query);
    if (existing) {
      console.log(`  – patient ${data.name} already exists`);
      return existing;
    }
    const p = await Patient.create({
      ...data,
      is_active: true,
      created_by: admin._id,
    });
    console.log(`  ✓ patient  ${data.name} (${data.species})`);
    return p;
  }

  // Margaret's dogs
  const patient1 = await upsertPatient({
    name: "Bella",
    species: "canine",
    breed: "Golden Retriever",
    sex: "female",
    is_altered: true,
    date_of_birth: new Date("2019-06-15"),
    color: "Golden",
    microchip_number: "985141002345678",
    primary_client_id: client1._id,
    location_id: location._id,
  });
  const patient2 = await upsertPatient({
    name: "Max",
    species: "canine",
    breed: "Labrador Mix",
    sex: "male",
    is_altered: true,
    date_of_birth: new Date("2021-03-22"),
    color: "Black",
    microchip_number: "985141002345679",
    primary_client_id: client1._id,
    location_id: location._id,
  });
  // Carlos's cat
  const patient3 = await upsertPatient({
    name: "Luna",
    species: "feline",
    breed: "Domestic Shorthair",
    sex: "female",
    is_altered: true,
    date_of_birth: new Date("2018-11-05"),
    color: "Tabby",
    microchip_number: "985141002345680",
    primary_client_id: client2._id,
    location_id: location._id,
  });
  // Amy's pets
  const patient4 = await upsertPatient({
    name: "Oliver",
    species: "feline",
    breed: "Maine Coon",
    sex: "male",
    is_altered: true,
    date_of_birth: new Date("2020-07-18"),
    color: "Brown Tabby",
    microchip_number: "985141002345681",
    primary_client_id: client3._id,
    location_id: location._id,
  });
  const patient5 = await upsertPatient({
    name: "Coco",
    species: "canine",
    breed: "Chihuahua Mix",
    sex: "female",
    is_altered: false,
    date_of_birth: new Date("2022-01-10"),
    color: "Tan",
    microchip_number: "985141002345682",
    primary_client_id: client3._id,
    location_id: location._id,
  });
  // Tom's dog
  const patient6 = await upsertPatient({
    name: "Bear",
    species: "canine",
    breed: "German Shepherd",
    sex: "male",
    is_altered: false,
    date_of_birth: new Date("2017-09-30"),
    color: "Black & Tan",
    microchip_number: "985141002345683",
    primary_client_id: client4._id,
    location_id: location._id,
  });
  // Diane's bird
  const patient7 = await upsertPatient({
    name: "Kiwi",
    species: "avian",
    breed: "Cockatiel",
    sex: "unknown",
    is_altered: false,
    approximate_age: "3 years",
    color: "Yellow & Grey",
    primary_client_id: client5._id,
    location_id: location._id,
  });
  // Diane's cat
  const patient8 = await upsertPatient({
    name: "Misty",
    species: "feline",
    breed: "Persian",
    sex: "female",
    is_altered: true,
    date_of_birth: new Date("2015-04-20"),
    color: "White",
    microchip_number: "985141002345684",
    primary_client_id: client5._id,
    location_id: location._id,
  });
  // Robert's dog
  const patient9 = await upsertPatient({
    name: "Rex",
    species: "canine",
    breed: "Pit Bull Mix",
    sex: "male",
    is_altered: true,
    date_of_birth: new Date("2020-12-01"),
    color: "Brindle",
    microchip_number: "985141002345685",
    primary_client_id: client6._id,
    location_id: location._id,
  });
  // Priya's cat
  const patient10 = await upsertPatient({
    name: "Mango",
    species: "feline",
    breed: "Domestic Shorthair",
    sex: "male",
    is_altered: true,
    date_of_birth: new Date("2023-02-14"),
    color: "Orange Tabby",
    microchip_number: "985141002345686",
    primary_client_id: client7._id,
    location_id: location._id,
  });
  // Derek's dog
  const patient11 = await upsertPatient({
    name: "Cooper",
    species: "canine",
    breed: "Beagle Mix",
    sex: "male",
    is_altered: true,
    date_of_birth: new Date("2021-08-05"),
    color: "Tricolor",
    microchip_number: "985141002345687",
    primary_client_id: client8._id,
    location_id: location._id,
  });

  // ── 8. APPOINTMENTS (PAST) ───────────────────────────────────────────────────
  console.log("\n── Appointments (Past) ──");

  async function createAppointment(data) {
    const dayStart = new Date(data.scheduled_at);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(data.scheduled_at);
    dayEnd.setHours(23, 59, 59, 999);
    const existing = await Appointment.findOne({
      patient_id: data.patient_id,
      scheduled_at: { $gte: dayStart, $lte: dayEnd },
    });
    if (existing) {
      return existing;
    }
    const a = await Appointment.create({ ...data, created_by: admin._id });
    console.log(
      `  ✓ appointment  ${data.appointment_type}  ${data.scheduled_at.toDateString()}`,
    );
    return a;
  }

  const appt1 = await createAppointment({
    patient_id: patient1._id,
    client_id: client1._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: daysAgo(90),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "checked-out",
    reason: "Annual wellness exam",
  });
  const appt2 = await createAppointment({
    patient_id: patient3._id,
    client_id: client2._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: daysAgo(45),
    duration_minutes: 30,
    appointment_type: "sick",
    status: "checked-out",
    reason: "Weight loss and increased appetite",
  });
  const appt3 = await createAppointment({
    patient_id: patient6._id,
    client_id: client4._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysAgo(30),
    duration_minutes: 45,
    appointment_type: "sick",
    status: "checked-out",
    reason: "Rear limb stiffness",
  });
  const appt4 = await createAppointment({
    patient_id: patient4._id,
    client_id: client3._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysAgo(60),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "checked-out",
    reason: "Annual wellness exam",
  });
  const appt5 = await createAppointment({
    patient_id: patient1._id,
    client_id: client1._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: daysAgo(10),
    duration_minutes: 30,
    appointment_type: "sick",
    status: "checked-out",
    reason: "Ear scratching",
  });
  const appt6 = await createAppointment({
    patient_id: patient9._id,
    client_id: client6._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysAgo(20),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "checked-out",
    reason: "Annual wellness exam",
  });

  // ── 9. VISITS ────────────────────────────────────────────────────────────────
  console.log("\n── Visits ──");

  async function createVisit(data) {
    const start = new Date(data.visit_date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(data.visit_date);
    end.setHours(23, 59, 59, 999);
    const existing = await Visit.findOne({
      patient_id: data.patient_id,
      visit_date: { $gte: start, $lte: end },
    });
    if (existing) {
      console.log(
        `  – visit for patient ${data.patient_id} on ${data.visit_date.toDateString()} already exists`,
      );
      return existing;
    }
    const v = await Visit.create({ ...data, created_by: admin._id });
    console.log(`  ✓ visit  ${data.visit_date.toDateString()}`);
    return v;
  }

  // Bella — annual wellness 90 days ago
  const visit1 = await createVisit({
    patient_id: patient1._id,
    appointment_id: appt1._id,
    location_id: location._id,
    provider_id: vet1._id,
    visit_date: daysAgo(90),
    chief_complaint: "Annual wellness exam",
    weight_kg: 28.4,
    temperature_c: 38.6,
    heart_rate_bpm: 72,
    respiratory_rate: 18,
    subjective:
      "Owner reports Bella is eating and drinking normally, active and playful.",
    objective:
      "Alert and bright. BCS 5/9. Coat in good condition. No masses palpated. Ears clear bilaterally. Dentition grade 1.",
    assessment: "Healthy adult dog. Due for annual vaccines.",
    plan: "Administered DA2PP, rabies, and bordetella. Heartworm test negative. Fecal float negative. Recommend dental cleaning in 6 months.",
    status: "signed-off",
  });

  // Luna — sick visit 45 days ago (hyperthyroidism)
  const visit2 = await createVisit({
    patient_id: patient3._id,
    appointment_id: appt2._id,
    location_id: location._id,
    provider_id: vet1._id,
    visit_date: daysAgo(45),
    chief_complaint: "Weight loss and increased appetite",
    weight_kg: 3.2,
    temperature_c: 39.1,
    heart_rate_bpm: 210,
    respiratory_rate: 28,
    subjective:
      "Owner notes Luna has lost ~1 kg over 2 months despite eating voraciously. Increased vocalization at night.",
    objective:
      "Thin body condition (BCS 2/9). Palpable thyroid enlargement. Elevated HR. Coat unkempt.",
    assessment:
      "Suspected hyperthyroidism. T4 markedly elevated at 8.2 µg/dL (ref 0.8–4.0).",
    plan: "Initiated methimazole 5 mg PO BID. Recheck T4 in 4 weeks. Educate owner on pill administration and monitoring.",
    status: "signed-off",
  });

  // Bear — sick visit 30 days ago (hip dysplasia)
  const visit3 = await createVisit({
    patient_id: patient6._id,
    appointment_id: appt3._id,
    location_id: location._id,
    provider_id: vet2._id,
    visit_date: daysAgo(30),
    chief_complaint: "Progressive rear limb stiffness",
    weight_kg: 34.1,
    temperature_c: 38.4,
    heart_rate_bpm: 68,
    respiratory_rate: 16,
    subjective:
      "Owner reports Bear has difficulty rising, especially in the morning. Activity level decreased over past 3 months.",
    objective:
      "Muscle atrophy bilateral hindquarters. Crepitus on hip extension. Pain score 3/5 on manipulation.",
    assessment:
      "Hip dysplasia with secondary osteoarthritis. Radiographs confirm bilateral shallow acetabular coverage.",
    plan: "Started carprofen 75 mg PO SID with food. Weight management counseling. Recheck radiographs in 3 months. Referral for orthopedic evaluation if no improvement.",
    status: "signed-off",
  });

  // Oliver — annual wellness 60 days ago
  const visit4 = await createVisit({
    patient_id: patient4._id,
    appointment_id: appt4._id,
    location_id: location._id,
    provider_id: vet2._id,
    visit_date: daysAgo(60),
    chief_complaint: "Annual wellness exam",
    weight_kg: 6.8,
    temperature_c: 38.7,
    heart_rate_bpm: 162,
    respiratory_rate: 22,
    subjective:
      "Owner reports Oliver is doing well. Good appetite and litter box habits normal.",
    objective:
      "BCS 5/9. Coat in excellent condition. Oral cavity: grade 2 dental disease noted. Ears and eyes clear.",
    assessment:
      "Healthy adult cat. Dental disease grade 2. Due for annual vaccines.",
    plan: "Administered FVRCP and rabies. FeLV/FIV test negative. Scheduled dental cleaning for next month.",
    status: "signed-off",
  });

  // Bella — ear infection sick visit 10 days ago
  const visit5 = await createVisit({
    patient_id: patient1._id,
    appointment_id: appt5._id,
    location_id: location._id,
    provider_id: vet1._id,
    visit_date: daysAgo(10),
    chief_complaint: "Ear scratching and head shaking for 5 days",
    weight_kg: 28.8,
    temperature_c: 38.5,
    heart_rate_bpm: 74,
    respiratory_rate: 18,
    subjective:
      "Owner reports Bella has been shaking her head and scratching at both ears since last Tuesday. Slight odor noted.",
    objective:
      "Both ear canals erythematous with dark waxy discharge. Cytology: cocci and yeast organisms on both sides.",
    assessment:
      "Bilateral otitis externa with mixed bacterial and yeast infection.",
    plan: "Clean ears. Prescribed Otomax BID for 10 days. Recheck in 2 weeks. Allergy workup recommended if recurrent.",
    status: "signed-off",
  });

  // Rex — wellness 20 days ago
  const visit6 = await createVisit({
    patient_id: patient9._id,
    appointment_id: appt6._id,
    location_id: location._id,
    provider_id: vet2._id,
    visit_date: daysAgo(20),
    chief_complaint: "Annual wellness exam",
    weight_kg: 25.0,
    temperature_c: 38.5,
    heart_rate_bpm: 80,
    respiratory_rate: 20,
    subjective: "Owner reports Rex is active and healthy. No concerns.",
    objective: "BCS 5/9. Coat in good condition. No abnormalities detected.",
    assessment: "Healthy adult dog.",
    plan: "Administered DA2PP, rabies. Heartworm test negative.",
    status: "signed-off",
  });

  // ── 10. APPOINTMENTS (UPCOMING & TODAY) ─────────────────────────────────────
  console.log("\n── Appointments (Upcoming & Today) ──");

  // Upcoming appointments
  await createAppointment({
    patient_id: patient3._id,
    client_id: client2._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: daysFromNow(5),
    duration_minutes: 20,
    appointment_type: "follow-up",
    status: "confirmed",
    reason: "T4 recheck - hyperthyroidism",
  });
  await createAppointment({
    patient_id: patient4._id,
    client_id: client3._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysFromNow(8),
    duration_minutes: 90,
    appointment_type: "dental",
    status: "confirmed",
    reason: "Dental cleaning",
  });
  await createAppointment({
    patient_id: patient2._id,
    client_id: client1._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: daysFromNow(12),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "scheduled",
    reason: "Annual wellness exam",
  });
  await createAppointment({
    patient_id: patient5._id,
    client_id: client3._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysFromNow(3),
    duration_minutes: 30,
    appointment_type: "vaccine",
    status: "confirmed",
    reason: "Spay consultation and vaccines",
  });
  await createAppointment({
    patient_id: patient8._id,
    client_id: client5._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: daysFromNow(14),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "scheduled",
    reason: "Senior wellness check",
  });
  await createAppointment({
    patient_id: patient7._id,
    client_id: client5._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysFromNow(1),
    duration_minutes: 30,
    appointment_type: "sick",
    status: "confirmed",
    reason: "Feather plucking behavior",
  });
  await createAppointment({
    patient_id: patient6._id,
    client_id: client4._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: daysFromNow(20),
    duration_minutes: 30,
    appointment_type: "follow-up",
    status: "scheduled",
    reason: "Hip dysplasia recheck",
  });

  // ── TODAY: Full day schedule — all statuses ────────────────────────────────
  function todayAt(h, m) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  }

  // 1. Bella — 8:30 AM — completed follow-up, post ear infection (with linked visit)
  const todayBellaAppt = await createAppointment({
    patient_id: patient1._id,
    client_id: client1._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: todayAt(8, 30),
    duration_minutes: 20,
    appointment_type: "follow-up",
    status: "checked-out",
    reason: "Ear recheck — 10 days post Otomax treatment",
  });
  if (!(await Visit.findOne({ appointment_id: todayBellaAppt._id }))) {
    await Visit.create({
      patient_id: patient1._id,
      appointment_id: todayBellaAppt._id,
      location_id: location._id,
      provider_id: vet1._id,
      visit_date: todayAt(8, 30),
      chief_complaint: "Ear recheck — 10 days post Otomax treatment",
      weight_kg: 28.9,
      temperature_c: 38.4,
      heart_rate_bpm: 70,
      respiratory_rate: 16,
      subjective:
        "Owner reports significant improvement. No head shaking in past 5 days. Ears much less irritated.",
      objective:
        "Ear canals: mild residual erythema, dark discharge resolved. Cytology negative for organisms bilaterally.",
      assessment:
        "Resolving bilateral otitis externa. Excellent response to Otomax.",
      plan: "Discontinue Otomax. Monitor for recurrence. Allergy consult recommended if infection recurs within 6 months.",
      status: "signed-off",
      created_by: admin._id,
    });
    console.log("  ✓ visit  today 08:30 / completed (Bella — ear recheck)");
  }

  // 2. Luna — 9:00 AM — checked-in (T4 recheck, 4-week hyperthyroidism management)
  await createAppointment({
    patient_id: patient3._id,
    client_id: client2._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: todayAt(9, 0),
    duration_minutes: 20,
    appointment_type: "follow-up",
    status: "checked-in",
    reason: "T4 recheck — hyperthyroidism management (4-wk recheck)",
  });

  // 3. Misty — 9:30 AM — confirmed (senior annual wellness)
  await createAppointment({
    patient_id: patient8._id,
    client_id: client5._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: todayAt(9, 30),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "confirmed",
    reason: "Senior annual wellness exam",
  });

  // 4. Max — 10:00 AM — checked-in (vomiting x 2 days)
  await createAppointment({
    patient_id: patient2._id,
    client_id: client1._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: todayAt(10, 0),
    duration_minutes: 30,
    appointment_type: "sick",
    status: "checked-in",
    reason: "Vomiting x 2 days",
  });

  // 5. Oliver — 10:30 AM — no-show (post-dental recheck)
  await createAppointment({
    patient_id: patient4._id,
    client_id: client3._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: todayAt(10, 30),
    duration_minutes: 20,
    appointment_type: "follow-up",
    status: "no-show",
    reason: "Post-dental cleaning recheck",
  });

  // 6. Bear — 11:00 AM — scheduled (hip dysplasia 30-day follow-up)
  await createAppointment({
    patient_id: patient6._id,
    client_id: client4._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: todayAt(11, 0),
    duration_minutes: 30,
    appointment_type: "follow-up",
    status: "scheduled",
    reason: "Hip dysplasia recheck — 30-day carprofen follow-up",
  });

  // 7. Rex — 12:30 PM — cancelled (nail trim + weight check)
  await createAppointment({
    patient_id: patient9._id,
    client_id: client6._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: todayAt(12, 30),
    duration_minutes: 20,
    appointment_type: "wellness",
    status: "cancelled",
    reason: "Nail trim and weight check",
  });

  // 8. Coco — 2:30 PM — in-progress (puppy vaccines) with linked visit
  const todayCocoAppt = await createAppointment({
    patient_id: patient5._id,
    client_id: client3._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: todayAt(14, 30),
    duration_minutes: 30,
    appointment_type: "wellness",
    status: "being-seen",
    reason: "Puppy wellness and first vaccines",
  });
  let todayCocoVisit = await Visit.findOne({
    appointment_id: todayCocoAppt._id,
  });
  if (!todayCocoVisit) {
    todayCocoVisit = await Visit.create({
      patient_id: patient5._id,
      appointment_id: todayCocoAppt._id,
      location_id: location._id,
      provider_id: vet2._id,
      visit_date: todayAt(14, 30),
      chief_complaint: "Puppy wellness and first vaccines",
      weight_kg: 2.1,
      temperature_c: 38.9,
      heart_rate_bpm: 148,
      respiratory_rate: 30,
      subjective:
        "Owner reports Coco is eating well and very playful. No concerns.",
      status: "in-progress",
      created_by: admin._id,
    });
    console.log("  ✓ visit  today 14:30 / in-progress (Coco — puppy wellness)");
  }

  // 9. Kiwi — 3:30 PM — confirmed (feather plucking, worsening)
  await createAppointment({
    patient_id: patient7._id,
    client_id: client5._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: todayAt(15, 30),
    duration_minutes: 30,
    appointment_type: "sick",
    status: "confirmed",
    reason: "Feather plucking — worsening over past 2 weeks",
  });

  // 10. Mango (Priya Sharma's cat) — 9:45 AM — in-progress, upper respiratory
  const todayMangoAppt = await createAppointment({
    patient_id: patient10._id,
    client_id: client7._id,
    location_id: location._id,
    provider_id: vet1._id,
    scheduled_at: todayAt(9, 45),
    duration_minutes: 20,
    appointment_type: "sick",
    status: "being-seen",
    reason: "Sneezing and nasal discharge since yesterday",
  });
  let todayMangoVisit = await Visit.findOne({
    appointment_id: todayMangoAppt._id,
  });
  if (!todayMangoVisit) {
    todayMangoVisit = await Visit.create({
      patient_id: patient10._id,
      appointment_id: todayMangoAppt._id,
      location_id: location._id,
      provider_id: vet1._id,
      visit_date: todayAt(9, 45),
      chief_complaint: "Sneezing and nasal discharge since yesterday",
      weight_kg: 4.1,
      temperature_c: 39.3,
      heart_rate_bpm: 190,
      respiratory_rate: 32,
      subjective:
        "Owner reports Mango has been sneezing frequently since yesterday morning with clear nasal discharge. Eating slightly less than normal.",
      status: "in-progress",
      created_by: admin._id,
    });
    console.log(
      "  ✓ visit  today 09:45 / in-progress (Mango — upper respiratory)",
    );
  }

  // 11. Cooper (Derek Mills's beagle) — 11:15 AM — completed, carpal sprain
  const todayCooperAppt = await createAppointment({
    patient_id: patient11._id,
    client_id: client8._id,
    location_id: location._id,
    provider_id: vet2._id,
    scheduled_at: todayAt(11, 15),
    duration_minutes: 30,
    appointment_type: "sick",
    status: "checked-out",
    reason: "Limping on right front leg after running at dog park",
  });
  let todayCooperVisit = await Visit.findOne({
    appointment_id: todayCooperAppt._id,
  });
  if (!todayCooperVisit) {
    todayCooperVisit = await Visit.create({
      patient_id: patient11._id,
      appointment_id: todayCooperAppt._id,
      location_id: location._id,
      provider_id: vet2._id,
      visit_date: todayAt(11, 15),
      chief_complaint: "Limping on right front leg after running at dog park",
      weight_kg: 12.3,
      temperature_c: 38.6,
      heart_rate_bpm: 88,
      respiratory_rate: 22,
      subjective:
        "Owner reports Cooper started limping after playing fetch at the dog park this morning. No known trauma witnessed. No prior lameness.",
      objective:
        "Mild soft-tissue swelling around right carpus. Pain elicited on carpal flexion. No crepitus. Neurovascular intact distally.",
      assessment: "Carpal sprain / soft-tissue injury, right front limb.",
      plan: "Administered meloxicam injection in-clinic. Dispensed carprofen 25 mg PO SID × 5 days. Strict leash-only activity. Recheck if not improved in 5 days or if lameness worsens.",
      status: "signed-off",
      created_by: admin._id,
    });
    console.log("  ✓ visit  today 11:15 / completed (Cooper — carpal sprain)");
  }

  // ── 11. VACCINATIONS ─────────────────────────────────────────────────────────
  console.log("\n── Vaccinations ──");

  async function createVaccination(data) {
    const existing = await Vaccination.findOne({
      patient_id: data.patient_id,
      vaccine_name: data.vaccine_name,
      visit_id: data.visit_id ?? null,
    });
    if (existing) {
      return existing;
    }
    const v = await Vaccination.create({ ...data, created_by: admin._id });
    console.log(`  ✓ vaccination  ${data.vaccine_name}`);
    return v;
  }

  // Bella (wellness 90 days ago)
  await createVaccination({
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    vaccine_name: "DA2PP",
    manufacturer: "Zoetis",
    lot_number: "ZT2024-112",
    administered_at: daysAgo(90),
    due_date: daysFromNow(275),
    administered_by: vet1._id,
    billing_quantity: 1,
    unit_price: 32.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createVaccination({
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2024-084",
    administered_at: daysAgo(90),
    expiration_date: daysFromNow(275),
    due_date: daysFromNow(275),
    administered_by: vet1._id,
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createVaccination({
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    vaccine_name: "Bordetella",
    manufacturer: "Merck",
    lot_number: "MK2024-331",
    administered_at: daysAgo(90),
    due_date: daysFromNow(185),
    administered_by: vet1._id,
    billing_quantity: 1,
    unit_price: 22.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Oliver (wellness 60 days ago)
  await createVaccination({
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    vaccine_name: "FVRCP",
    manufacturer: "Boehringer",
    lot_number: "BI2024-227",
    administered_at: daysAgo(60),
    due_date: daysFromNow(305),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 26.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createVaccination({
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2024-085",
    administered_at: daysAgo(60),
    due_date: daysFromNow(305),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Rex (wellness 20 days ago)
  await createVaccination({
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    vaccine_name: "DA2PP",
    manufacturer: "Zoetis",
    lot_number: "ZT2024-119",
    administered_at: daysAgo(20),
    due_date: daysFromNow(345),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 32.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createVaccination({
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2024-091",
    administered_at: daysAgo(20),
    due_date: daysFromNow(345),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Luna — rabies overdue (demo for portal)
  await createVaccination({
    patient_id: patient3._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2022-041",
    administered_at: daysAgo(380),
    due_date: daysAgo(15),
    administered_by: vet1._id,
    notes: "OVERDUE - owner reminded at last visit",
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createVaccination({
    patient_id: patient3._id,
    location_id: location._id,
    vaccine_name: "FVRCP",
    manufacturer: "Boehringer",
    lot_number: "BI2022-088",
    administered_at: daysAgo(380),
    due_date: daysFromNow(105),
    administered_by: vet1._id,
    billing_quantity: 1,
    unit_price: 26.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Max — overdue rabies (last given >1 year ago)
  await createVaccination({
    patient_id: patient2._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2023-017",
    administered_at: daysAgo(400),
    due_date: daysAgo(35),
    administered_by: vet1._id,
    notes: "OVERDUE",
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Bear — overdue bordetella (kennel cough, 6-month interval)
  await createVaccination({
    patient_id: patient6._id,
    location_id: location._id,
    vaccine_name: "Bordetella",
    manufacturer: "Merck",
    lot_number: "MK2023-205",
    administered_at: daysAgo(200),
    due_date: daysAgo(20),
    administered_by: vet2._id,
    notes: "OVERDUE",
    billing_quantity: 1,
    unit_price: 22.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Misty — overdue rabies (senior cat, last given >1 year ago)
  await createVaccination({
    patient_id: patient8._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2023-044",
    administered_at: daysAgo(375),
    due_date: daysAgo(10),
    administered_by: vet1._id,
    notes: "OVERDUE",
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Misty — FVRCP due soon (5 days)
  await createVaccination({
    patient_id: patient8._id,
    location_id: location._id,
    vaccine_name: "FVRCP",
    manufacturer: "Boehringer",
    lot_number: "BI2023-119",
    administered_at: daysAgo(360),
    due_date: daysFromNow(5),
    administered_by: vet1._id,
    billing_quantity: 1,
    unit_price: 26.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Coco — rabies due soon (10 days, never vaccinated in system)
  await createVaccination({
    patient_id: patient5._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2023-088",
    administered_at: daysAgo(355),
    due_date: daysFromNow(10),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Max — DA2PP due soon (18 days)
  await createVaccination({
    patient_id: patient2._id,
    location_id: location._id,
    vaccine_name: "DA2PP",
    manufacturer: "Zoetis",
    lot_number: "ZT2023-071",
    administered_at: daysAgo(347),
    due_date: daysFromNow(18),
    administered_by: vet1._id,
    billing_quantity: 1,
    unit_price: 32.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Bear — rabies due soon (21 days)
  await createVaccination({
    patient_id: patient6._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2023-062",
    administered_at: daysAgo(344),
    due_date: daysFromNow(21),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // Coco — today, puppy wellness (in-progress, unposted billing)
  await createVaccination({
    patient_id: patient5._id,
    visit_id: todayCocoVisit?._id,
    location_id: location._id,
    vaccine_name: "DA2PP",
    manufacturer: "Zoetis",
    lot_number: "ZT2026-001",
    administered_at: new Date(),
    due_date: daysFromNow(365),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 32.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createVaccination({
    patient_id: patient5._id,
    visit_id: todayCocoVisit?._id,
    location_id: location._id,
    vaccine_name: "Rabies (1 year)",
    manufacturer: "Merial",
    lot_number: "ME2026-001",
    administered_at: new Date(),
    due_date: daysFromNow(365),
    administered_by: vet2._id,
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // ── 12. DIAGNOSES ────────────────────────────────────────────────────────────
  console.log("\n── Diagnoses ──");

  async function createDiagnosis(data) {
    const existing = await Diagnosis.findOne({
      patient_id: data.patient_id,
      description: data.description,
    });
    if (existing) {
      console.log(`  – diagnosis already exists`);
      return existing;
    }
    const d = await Diagnosis.create({ ...data, created_by: admin._id });
    console.log(`  ✓ diagnosis  ${data.description.substring(0, 40)}`);
    return d;
  }

  await createDiagnosis({
    patient_id: patient3._id,
    visit_id: visit2._id,
    description: "Hyperthyroidism (feline)",
    code: "VD-006",
    nature: "chronic",
    status: "confirmed",
    diagnosed_at: daysAgo(45),
    diagnosed_by: vet1._id,
  });
  await createDiagnosis({
    patient_id: patient6._id,
    visit_id: visit3._id,
    description: "Hip dysplasia with secondary osteoarthritis",
    code: "VD-005",
    nature: "chronic",
    status: "confirmed",
    diagnosed_at: daysAgo(30),
    diagnosed_by: vet2._id,
  });
  await createDiagnosis({
    patient_id: patient1._id,
    visit_id: visit5._id,
    description: "Bilateral otitis externa - mixed infection",
    code: "VD-001",
    nature: "acute",
    status: "confirmed",
    diagnosed_at: daysAgo(10),
    diagnosed_by: vet1._id,
  });
  await createDiagnosis({
    patient_id: patient4._id,
    visit_id: visit4._id,
    description: "Dental disease - grade 2",
    code: "VD-002",
    nature: "chronic",
    status: "confirmed",
    diagnosed_at: daysAgo(60),
    diagnosed_by: vet2._id,
  });
  await createDiagnosis({
    patient_id: patient8._id,
    description: "Feline diabetes mellitus",
    code: "VD-007",
    nature: "chronic",
    status: "confirmed",
    diagnosed_at: daysAgo(180),
    diagnosed_by: vet1._id,
    notes: "Owner managing with insulin. Stable.",
  });
  await createDiagnosis({
    patient_id: patient1._id,
    description: "Urinary tract infection",
    code: "VD-004",
    nature: "acute",
    status: "resolved",
    diagnosed_at: daysAgo(200),
    resolved_at: daysAgo(185),
    diagnosed_by: vet1._id,
  });

  // ── helper: post a vaccination / prescription / lab order to the ledger ──────
  async function postItemCharge({
    model,
    doc,
    sourceType,
    description,
    clientId,
    patientId,
    visitId,
    locationId,
    postedAt,
  }) {
    if (!doc || doc.unit_price == null) return;
    if (await Charge.findOne({ source_id: doc._id })) return;
    const now = postedAt ?? new Date();
    await Charge.create({
      client_id: clientId,
      patient_id: patientId,
      visit_id: visitId ?? undefined,
      location_id: locationId,
      source_type: sourceType,
      source_id: doc._id,
      description,
      quantity: doc.billing_quantity ?? 1,
      unit_price: doc.unit_price,
      is_taxable: doc.is_taxable ?? false,
      tax_rate: doc.tax_rate ?? 0,
      tax_amount: doc.tax_amount ?? 0,
      total_amount: doc.total_amount ?? doc.unit_price,
      posted_at: now,
      posted_by: admin._id,
      created_by: admin._id,
    });
    await model.findByIdAndUpdate(doc._id, {
      is_posted: true,
      posted_at: now,
      posted_by: admin._id,
    });
    console.log(
      `  ✓ posted ${sourceType} charge  ${description}  $${(doc.total_amount ?? doc.unit_price).toFixed(2)}`,
    );
  }

  // ── 13. LAB ORDERS ──────────────────────────────────────────────────────────
  console.log("\n── Lab Orders ──");

  async function createLabOrder(data) {
    const existing = await LabOrder.findOne({
      patient_id: data.patient_id,
      test_name: data.test_name,
      visit_id: data.visit_id ?? null,
    });
    if (existing) {
      return existing;
    }
    const lr = await LabOrder.create({ ...data, created_by: admin._id });
    console.log(`  ✓ lab order  ${data.test_name}`);
    return lr;
  }

  await createLabOrder({
    patient_id: patient3._id,
    visit_id: visit2._id,
    location_id: location._id,
    test_name: "T4 (thyroid) panel",
    result_value: "8.2",
    unit: "µg/dL",
    reference_range: "0.8–4.0",
    status: "final",
    collected_at: daysAgo(45),
    resulted_at: daysAgo(44),
    notes: "Markedly elevated, consistent with hyperthyroidism",
    billing_quantity: 1,
    unit_price: 55.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createLabOrder({
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    test_name: "Heartworm antigen test",
    result_value: "Negative",
    unit: null,
    reference_range: "Negative",
    status: "final",
    collected_at: daysAgo(90),
    resulted_at: daysAgo(90),
    billing_quantity: 1,
    unit_price: 38.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createLabOrder({
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    test_name: "Fecal float (parasite screen)",
    result_value: "Negative",
    unit: null,
    reference_range: "Negative",
    status: "final",
    collected_at: daysAgo(90),
    resulted_at: daysAgo(88),
    billing_quantity: 1,
    unit_price: 22.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createLabOrder({
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    test_name: "Feline leukemia / FIV combo",
    result_value: "Negative / Negative",
    unit: null,
    reference_range: "Negative / Negative",
    status: "final",
    collected_at: daysAgo(60),
    resulted_at: daysAgo(60),
    billing_quantity: 1,
    unit_price: 45.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createLabOrder({
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    test_name: "Heartworm antigen test",
    result_value: "Negative",
    unit: null,
    reference_range: "Negative",
    status: "final",
    collected_at: daysAgo(20),
    resulted_at: daysAgo(20),
    billing_quantity: 1,
    unit_price: 38.0,
    is_taxable: false,
    tax_rate: 0,
  });
  const labMistyGlucose = await createLabOrder({
    patient_id: patient8._id,
    location_id: location._id,
    test_name: "Blood glucose",
    result_value: "312",
    unit: "mg/dL",
    reference_range: "65–120",
    status: "final",
    collected_at: daysAgo(30),
    resulted_at: daysAgo(30),
    notes: "Elevated - confirming ongoing insulin therapy adjustment needed",
    billing_quantity: 1,
    unit_price: 25.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await postItemCharge({
    model: LabOrder,
    doc: labMistyGlucose,
    sourceType: "lab_order",
    description: "Blood glucose",
    clientId: client5._id,
    patientId: patient8._id,
    locationId: location._id,
    postedAt: daysAgo(30),
  });
  const labBearCBC = await createLabOrder({
    patient_id: patient6._id,
    visit_id: visit3._id,
    location_id: location._id,
    test_name: "Complete blood count (CBC)",
    result_value: "Pending",
    unit: null,
    reference_range: null,
    status: "pending",
    collected_at: daysAgo(30),
    notes: "Sent to external lab",
    billing_quantity: 1,
    unit_price: 85.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await postItemCharge({
    model: LabOrder,
    doc: labBearCBC,
    sourceType: "lab_order",
    description: "Complete blood count (CBC)",
    clientId: client4._id,
    patientId: patient6._id,
    visitId: visit3._id,
    locationId: location._id,
    postedAt: daysAgo(30),
  });

  // ── 14. PRESCRIPTIONS ────────────────────────────────────────────────────────
  console.log("\n── Prescriptions ──");

  async function createPrescription(data) {
    const existing = await Prescription.findOne({
      patient_id: data.patient_id,
      medication_name: data.medication_name,
    });
    if (existing) {
      return existing;
    }
    const p = await Prescription.create({ ...data, created_by: admin._id });
    console.log(`  ✓ prescription  ${data.medication_name}`);
    return p;
  }

  await createPrescription({
    patient_id: patient3._id,
    visit_id: visit2._id,
    location_id: location._id,
    medication_name: "Methimazole 5 mg",
    dosage: "5 mg",
    frequency: "Twice daily (BID)",
    route: "oral",
    quantity: "60 tablets",
    refills: 2,
    start_date: daysAgo(45),
    prescribed_by: vet1._id,
    status: "active",
    notes: "Give with food. Monitor for vomiting/anorexia.",
    billing_quantity: 1,
    unit_price: 42.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createPrescription({
    patient_id: patient6._id,
    visit_id: visit3._id,
    location_id: location._id,
    medication_name: "Vetprofen (carprofen) 75 mg",
    dosage: "75 mg",
    frequency: "Once daily (SID) with food",
    route: "oral",
    quantity: "30 tablets",
    refills: 3,
    start_date: daysAgo(30),
    prescribed_by: vet2._id,
    status: "active",
    notes: "Monitor for GI upset. Recheck liver values in 3 months.",
    billing_quantity: 1,
    unit_price: 38.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await createPrescription({
    patient_id: patient1._id,
    visit_id: visit5._id,
    location_id: location._id,
    medication_name: "Otomax ear ointment",
    dosage: "4 drops per ear",
    frequency: "Twice daily (BID)",
    route: "otic",
    quantity: "1 tube (7.5g)",
    refills: 0,
    start_date: daysAgo(10),
    end_date: daysFromNow(4),
    prescribed_by: vet1._id,
    status: "active",
    billing_quantity: 1,
    unit_price: 28.0,
    is_taxable: false,
    tax_rate: 0,
  });
  const rxMistyInsulin = await createPrescription({
    patient_id: patient8._id,
    location_id: location._id,
    medication_name: "Insulin (Vetsulin) 40 IU/mL",
    dosage: "2 IU",
    frequency: "Twice daily (BID) with meals",
    route: "injectable",
    quantity: "1 vial (10 mL)",
    refills: 5,
    start_date: daysAgo(180),
    prescribed_by: vet1._id,
    status: "active",
    notes: "Refrigerate. Rotate injection sites.",
    billing_quantity: 1,
    unit_price: 78.0,
    is_taxable: false,
    tax_rate: 0,
  });
  await postItemCharge({
    model: Prescription,
    doc: rxMistyInsulin,
    sourceType: "prescription",
    description: "Insulin (Vetsulin) 40 IU/mL",
    clientId: client5._id,
    patientId: patient8._id,
    locationId: location._id,
    postedAt: daysAgo(180),
  });
  await createPrescription({
    patient_id: patient1._id,
    location_id: location._id,
    medication_name: "Amoxicillin 250 mg",
    dosage: "250 mg",
    frequency: "Twice daily (BID)",
    route: "oral",
    quantity: "30 tablets",
    refills: 0,
    start_date: daysAgo(200),
    end_date: daysAgo(186),
    prescribed_by: vet1._id,
    status: "completed",
    billing_quantity: 1,
    unit_price: 18.0,
    is_taxable: false,
    tax_rate: 0,
  });
  // Mango — amoxicillin for upper respiratory (today, unposted)
  await createPrescription({
    patient_id: patient10._id,
    visit_id: todayMangoVisit?._id,
    location_id: location._id,
    medication_name: "Amoxicillin 250 mg",
    dosage: "10 mg/kg",
    frequency: "Twice daily (BID)",
    route: "oral",
    quantity: "30 tablets",
    refills: 0,
    start_date: new Date(),
    prescribed_by: vet1._id,
    status: "active",
    notes: "Upper respiratory infection. Recheck in 7 days if not improving.",
    billing_quantity: 1,
    unit_price: 24.0,
    is_taxable: false,
    tax_rate: 0,
  });
  // Cooper — carprofen for carpal sprain (today, unposted)
  await createPrescription({
    patient_id: patient11._id,
    visit_id: todayCooperVisit?._id,
    location_id: location._id,
    medication_name: "Carprofen 25 mg",
    dosage: "25 mg",
    frequency: "Once daily (SID) with food",
    route: "oral",
    quantity: "5 tablets",
    refills: 0,
    start_date: new Date(),
    end_date: daysFromNow(5),
    prescribed_by: vet2._id,
    status: "active",
    billing_quantity: 1,
    unit_price: 30.0,
    is_taxable: false,
    tax_rate: 0,
  });

  // ── 15. SERVICE ITEMS ────────────────────────────────────────────────────────
  console.log("\n── Service Items ──");

  async function createServiceItem(data) {
    const existing = await ServiceItem.findOne({
      patient_id: data.patient_id,
      service_name: data.service_name,
      visit_id: data.visit_id ?? null,
    });
    let si;
    if (existing) {
      console.log(`  – service item already exists`);
      si = existing;
    } else {
      const tax_amount = parseFloat(
        (
          data.quantity *
          data.unit_price *
          ((data.tax_rate || 0) / 100)
        ).toFixed(2),
      );
      const total_amount = parseFloat(
        (data.quantity * data.unit_price + tax_amount).toFixed(2),
      );
      si = await ServiceItem.create({
        ...data,
        tax_amount,
        total_amount,
        status: "recorded",
        created_by: admin._id,
      });
      console.log(
        `  ✓ service item  ${data.service_name}  $${si.total_amount}`,
      );
    }
    // Ensure a posted Charge exists for this service item (idempotent)
    const existingCharge = await Charge.findOne({ source_id: si._id });
    if (!existingCharge) {
      const now = data.posted_at ?? new Date();
      await Charge.create({
        client_id: si.client_id,
        patient_id: si.patient_id,
        visit_id: si.visit_id,
        location_id: si.location_id,
        source_type: "service_item",
        source_id: si._id,
        description: si.service_name,
        quantity: si.quantity ?? 1,
        unit_price: si.unit_price,
        is_taxable: si.is_taxable ?? false,
        tax_rate: si.tax_rate ?? 0,
        tax_amount: si.tax_amount ?? 0,
        total_amount: si.total_amount ?? 0,
        posted_at: now,
        posted_by: admin._id,
        created_by: admin._id,
      });
      await ServiceItem.findByIdAndUpdate(si._id, {
        is_posted: true,
        posted_at: now,
        posted_by: admin._id,
      });
    }
    return si;
  }

  // Bella — wellness (90 days ago)
  const siBellaWellnessExam = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    service_name: "Annual wellness exam",
    quantity: 1,
    unit_price: 65.0,
    posted_at: daysAgo(90),
  });
  const siBellaWellnessDa2pp = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    service_name: "DA2PP vaccine",
    quantity: 1,
    unit_price: 32.0,
    posted_at: daysAgo(90),
  });
  const siBellaWellnessRabies = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    service_name: "Rabies vaccine",
    quantity: 1,
    unit_price: 28.0,
    posted_at: daysAgo(90),
  });
  const siBellaWellnessBord = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    service_name: "Bordetella vaccine",
    quantity: 1,
    unit_price: 28.0,
    posted_at: daysAgo(90),
  });
  const siBellaWellnessHw = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    service_name: "Heartworm antigen test",
    quantity: 1,
    unit_price: 38.0,
    posted_at: daysAgo(90),
  });
  const siBellaWellnessFecal = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit1._id,
    location_id: location._id,
    service_name: "Fecal float (parasite screen)",
    quantity: 1,
    unit_price: 35.0,
    posted_at: daysAgo(90),
  });
  // Luna — sick (45 days ago)
  const siLunaExam = await createServiceItem({
    client_id: client2._id,
    patient_id: patient3._id,
    visit_id: visit2._id,
    location_id: location._id,
    service_name: "Office visit - sick",
    quantity: 1,
    unit_price: 75.0,
    posted_at: daysAgo(45),
  });
  const siLunaT4 = await createServiceItem({
    client_id: client2._id,
    patient_id: patient3._id,
    visit_id: visit2._id,
    location_id: location._id,
    service_name: "T4 (thyroid) panel",
    quantity: 1,
    unit_price: 65.0,
    posted_at: daysAgo(45),
  });
  const siLunaRx = await createServiceItem({
    client_id: client2._id,
    patient_id: patient3._id,
    visit_id: visit2._id,
    location_id: location._id,
    service_name: "Methimazole 5 mg (60 tabs)",
    quantity: 1,
    unit_price: 42.0,
    posted_at: daysAgo(45),
  });
  // Bear — sick (30 days ago)
  const siBearExam = await createServiceItem({
    client_id: client4._id,
    patient_id: patient6._id,
    visit_id: visit3._id,
    location_id: location._id,
    service_name: "Office visit - sick",
    quantity: 1,
    unit_price: 75.0,
    posted_at: daysAgo(30),
  });
  const siBearXray = await createServiceItem({
    client_id: client4._id,
    patient_id: patient6._id,
    visit_id: visit3._id,
    location_id: location._id,
    service_name: "Radiograph - 2 views",
    quantity: 1,
    unit_price: 150.0,
    posted_at: daysAgo(30),
  });
  const siBearRx = await createServiceItem({
    client_id: client4._id,
    patient_id: patient6._id,
    visit_id: visit3._id,
    location_id: location._id,
    service_name: "Vetprofen (carprofen) 75 mg (30 tabs)",
    quantity: 1,
    unit_price: 55.0,
    posted_at: daysAgo(30),
  });
  // Oliver — wellness (60 days ago)
  const siOliverExam = await createServiceItem({
    client_id: client3._id,
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    service_name: "Annual wellness exam",
    quantity: 1,
    unit_price: 65.0,
    posted_at: daysAgo(60),
  });
  const siOliverFvrcp = await createServiceItem({
    client_id: client3._id,
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    service_name: "FVRCP vaccine",
    quantity: 1,
    unit_price: 30.0,
    posted_at: daysAgo(60),
  });
  const siOliverRabies = await createServiceItem({
    client_id: client3._id,
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    service_name: "Rabies vaccine",
    quantity: 1,
    unit_price: 28.0,
    posted_at: daysAgo(60),
  });
  const siOliverCombo = await createServiceItem({
    client_id: client3._id,
    patient_id: patient4._id,
    visit_id: visit4._id,
    location_id: location._id,
    service_name: "Feline leukemia / FIV combo",
    quantity: 1,
    unit_price: 42.0,
    posted_at: daysAgo(60),
  });
  // Bella — ear visit (10 days ago)
  const siBellaEarExam = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit5._id,
    location_id: location._id,
    service_name: "Office visit - sick",
    quantity: 1,
    unit_price: 75.0,
    posted_at: daysAgo(10),
  });
  const siBellaCytology = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit5._id,
    location_id: location._id,
    service_name: "Ear cytology",
    quantity: 1,
    unit_price: 45.0,
    posted_at: daysAgo(10),
  });
  const siBellaOtomax = await createServiceItem({
    client_id: client1._id,
    patient_id: patient1._id,
    visit_id: visit5._id,
    location_id: location._id,
    service_name: "Otomax ear ointment",
    quantity: 1,
    unit_price: 38.0,
    posted_at: daysAgo(10),
  });
  // Rex — wellness (20 days ago)
  const siRexExam = await createServiceItem({
    client_id: client6._id,
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    service_name: "Annual wellness exam",
    quantity: 1,
    unit_price: 65.0,
    posted_at: daysAgo(20),
  });
  const siRexDa2pp = await createServiceItem({
    client_id: client6._id,
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    service_name: "DA2PP vaccine",
    quantity: 1,
    unit_price: 32.0,
    posted_at: daysAgo(20),
  });
  const siRexRabies = await createServiceItem({
    client_id: client6._id,
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    service_name: "Rabies vaccine",
    quantity: 1,
    unit_price: 28.0,
    posted_at: daysAgo(20),
  });
  const siRexHw = await createServiceItem({
    client_id: client6._id,
    patient_id: patient9._id,
    visit_id: visit6._id,
    location_id: location._id,
    service_name: "Heartworm antigen test",
    quantity: 1,
    unit_price: 38.0,
    posted_at: daysAgo(20),
  });

  // Coco — today, puppy wellness (exam posted; vaccines are unposted vaccination records)
  const siCocoExam = await createServiceItem({
    client_id: client3._id,
    patient_id: patient5._id,
    visit_id: todayCocoVisit?._id,
    location_id: location._id,
    service_name: "Annual wellness exam",
    quantity: 1,
    unit_price: 65.0,
  });

  // Mango — today, upper respiratory (exam posted; Rx is unposted prescription record)
  const siMangoExam = await createServiceItem({
    client_id: client7._id,
    patient_id: patient10._id,
    visit_id: todayMangoVisit?._id,
    location_id: location._id,
    service_name: "Office visit - sick",
    quantity: 1,
    unit_price: 75.0,
  });

  // Cooper — today, carpal sprain (exam + radiograph posted; Rx is unposted prescription record)
  const siCooperExam = await createServiceItem({
    client_id: client8._id,
    patient_id: patient11._id,
    visit_id: todayCooperVisit?._id,
    location_id: location._id,
    service_name: "Office visit - sick",
    quantity: 1,
    unit_price: 75.0,
  });
  const siCooperXray = await createServiceItem({
    client_id: client8._id,
    patient_id: patient11._id,
    visit_id: todayCooperVisit?._id,
    location_id: location._id,
    service_name: "Radiograph - 2 views",
    quantity: 1,
    unit_price: 150.0,
  });

  // Suppress unused-variable warnings for items only needed for charge creation
  void siCocoExam;
  void siMangoExam;
  void siCooperXray;

  // ── 16. PAYMENTS ─────────────────────────────────────────────────────────────
  console.log("\n── Payments ──");

  async function createPayment(data) {
    // Use a date-range check (same day) to handle slight timestamp variance across runs
    const dayStart = new Date(data.payment_date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(data.payment_date);
    dayEnd.setHours(23, 59, 59, 999);
    const existing = await Payment.findOne({
      client_id: data.client_id,
      amount: data.amount,
      payment_date: { $gte: dayStart, $lte: dayEnd },
    });
    if (existing) {
      console.log(`  – payment already exists`);
      return existing;
    }
    const p = await Payment.create({
      ...data,
      status: "recorded",
      created_by: admin._id,
    });
    console.log(`  ✓ payment  $${data.amount}  ${data.payment_method}`);
    return p;
  }

  const pmtBellaWellness = await createPayment({
    client_id: client1._id,
    patient_id: patient1._id,
    location_id: location._id,
    amount: 226.0,
    payment_method: "credit card",
    payment_date: daysAgo(90),
    card_last_four: "4242",
    received_by: receptionist._id,
  });
  const pmtLuna = await createPayment({
    client_id: client2._id,
    patient_id: patient3._id,
    location_id: location._id,
    amount: 182.0,
    payment_method: "check",
    payment_date: daysAgo(45),
    check_number: "1047",
    received_by: receptionist._id,
  });
  const pmtBear = await createPayment({
    client_id: client4._id,
    patient_id: patient6._id,
    location_id: location._id,
    amount: 200.0,
    payment_method: "cash",
    payment_date: daysAgo(30),
    received_by: receptionist._id,
    notes: "Partial payment. Client to pay $80 balance at next visit.",
  });
  const pmtOliver = await createPayment({
    client_id: client3._id,
    patient_id: patient4._id,
    location_id: location._id,
    amount: 165.0,
    payment_method: "credit card",
    payment_date: daysAgo(60),
    card_last_four: "1234",
    received_by: receptionist._id,
  });
  const pmtBellaEar = await createPayment({
    client_id: client1._id,
    patient_id: patient1._id,
    location_id: location._id,
    amount: 158.0,
    payment_method: "debit card",
    payment_date: daysAgo(10),
    card_last_four: "5678",
    received_by: receptionist._id,
  });
  const pmtRex = await createPayment({
    client_id: client6._id,
    patient_id: patient9._id,
    location_id: location._id,
    amount: 163.0,
    payment_method: "cash",
    payment_date: daysAgo(20),
    received_by: receptionist._id,
  });

  // ── Payments with remaining balance (for allocation workflow testing) ────────

  // Amy Nguyen — $100 credit on account; Coco's $65 wellness charge is unallocated
  const pmtAmyCredit = await createPayment({
    client_id: client3._id,
    patient_id: patient5._id,
    location_id: location._id,
    amount: 100.0,
    payment_method: "cash",
    payment_date: daysAgo(5),
    received_by: receptionist._id,
    notes: "Credit on account for Coco procedures.",
  });

  // Tom Bradley — $80 balance payment; Bear's radiograph ($50) and Rx ($30) are outstanding
  const pmtTomBalance = await createPayment({
    client_id: client4._id,
    patient_id: patient6._id,
    location_id: location._id,
    amount: 80.0,
    payment_method: "check",
    payment_date: daysAgo(14),
    check_number: "1089",
    received_by: receptionist._id,
    notes: "Balance due from Bear's last visit.",
  });

  // Priya Sharma — full payment for Mango's sick visit, not yet allocated
  const pmtPriyaFull = await createPayment({
    client_id: client7._id,
    patient_id: patient10._id,
    location_id: location._id,
    amount: 75.0,
    payment_method: "credit card",
    payment_date: daysAgo(1),
    card_last_four: "9999",
    received_by: receptionist._id,
  });

  // Derek Mills — $225 payment for Cooper's visit; exam allocated at checkout, radiograph pending
  const pmtDerekPartial = await createPayment({
    client_id: client8._id,
    patient_id: patient11._id,
    location_id: location._id,
    amount: 225.0,
    payment_method: "credit card",
    payment_date: daysAgo(1),
    card_last_four: "3344",
    received_by: receptionist._id,
  });

  // Suppress unused-variable warnings for fully-unallocated payments
  void pmtAmyCredit;
  void pmtTomBalance;
  void pmtPriyaFull;

  // ── 17. PAYMENT ALLOCATIONS ──────────────────────────────────────────────────
  console.log("\n── Payment Allocations ──");

  async function createAllocation(paymentId, serviceItemId, clientId, amount) {
    const charge = await Charge.findOne({ source_id: serviceItemId });
    if (!charge) {
      console.log(`  – skipping allocation: no charge found for service item`);
      return;
    }
    const existing = await PaymentAllocation.findOne({
      payment_id: paymentId,
      charge_id: charge._id,
    });
    if (existing) {
      return;
    }
    await PaymentAllocation.create({
      payment_id: paymentId,
      charge_id: charge._id,
      client_id: clientId,
      amount,
      allocated_by: receptionist._id,
      allocated_at: new Date(),
      created_by: admin._id,
      updated_by: admin._id,
    });
    console.log(`  ✓ allocation  $${amount.toFixed(2)}`);
  }

  await createAllocation(
    pmtBellaWellness._id,
    siBellaWellnessExam._id,
    client1._id,
    65.0,
  );
  await createAllocation(
    pmtBellaWellness._id,
    siBellaWellnessDa2pp._id,
    client1._id,
    32.0,
  );
  await createAllocation(
    pmtBellaWellness._id,
    siBellaWellnessRabies._id,
    client1._id,
    28.0,
  );
  await createAllocation(
    pmtBellaWellness._id,
    siBellaWellnessBord._id,
    client1._id,
    28.0,
  );
  await createAllocation(
    pmtBellaWellness._id,
    siBellaWellnessHw._id,
    client1._id,
    38.0,
  );
  await createAllocation(
    pmtBellaWellness._id,
    siBellaWellnessFecal._id,
    client1._id,
    35.0,
  );
  await createAllocation(pmtLuna._id, siLunaExam._id, client2._id, 75.0);
  await createAllocation(pmtLuna._id, siLunaT4._id, client2._id, 65.0);
  await createAllocation(pmtLuna._id, siLunaRx._id, client2._id, 42.0);
  await createAllocation(pmtBear._id, siBearExam._id, client4._id, 75.0);
  await createAllocation(pmtBear._id, siBearXray._id, client4._id, 100.0); // partial
  await createAllocation(pmtBear._id, siBearRx._id, client4._id, 25.0); // partial
  await createAllocation(pmtOliver._id, siOliverExam._id, client3._id, 65.0);
  await createAllocation(pmtOliver._id, siOliverFvrcp._id, client3._id, 30.0);
  await createAllocation(pmtOliver._id, siOliverRabies._id, client3._id, 28.0);
  await createAllocation(pmtOliver._id, siOliverCombo._id, client3._id, 42.0);
  await createAllocation(
    pmtBellaEar._id,
    siBellaEarExam._id,
    client1._id,
    75.0,
  );
  await createAllocation(
    pmtBellaEar._id,
    siBellaCytology._id,
    client1._id,
    45.0,
  );
  await createAllocation(pmtBellaEar._id, siBellaOtomax._id, client1._id, 38.0);
  await createAllocation(pmtRex._id, siRexExam._id, client6._id, 65.0);
  await createAllocation(pmtRex._id, siRexDa2pp._id, client6._id, 32.0);
  await createAllocation(pmtRex._id, siRexRabies._id, client6._id, 28.0);
  await createAllocation(pmtRex._id, siRexHw._id, client6._id, 38.0);
  // Derek — partial: exam allocated ($75), radiograph ($150) left unallocated → $150 remaining
  await createAllocation(
    pmtDerekPartial._id,
    siCooperExam._id,
    client8._id,
    75.0,
  );

  // ── DONE ─────────────────────────────────────────────────────────────────────
  console.log("\n✅  Seed complete.\n");
  console.log("  Demo credentials:");
  console.log(`    Admin         ${ADMIN_EMAIL}  /  ${ADMIN_PASSWORD}`);
  console.log(
    "    Veterinarian  dr.chen@greenfield.vet        /  Greenfield2026!",
  );
  console.log(
    "    Veterinarian  dr.patel@greenfield.vet       /  Greenfield2026!",
  );
  console.log(
    "    Vet Tech      jessica.torres@greenfield.vet /  Greenfield2026!",
  );
  console.log(
    "    Receptionist  linda.kim@greenfield.vet      /  Greenfield2026!",
  );
  console.log(
    "    Pet Owner     margaret.hayes@example.com    /  PetOwner2026!",
  );
  console.log(
    "    Pet Owner     carlos.reyes@example.com      /  PetOwner2026!",
  );
} catch (err) {
  console.error("\n❌  Seed failed:", err.message);
  if (err.errors) console.error(err.errors);
  process.exit(1);
} finally {
  await mongoose.disconnect();
}
