import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/userModel.js";
import Person from "../models/personModel.js";

// Maps legacy role strings (and new app_role values) to the new schema.
const ROLE_MAP = {
  admin: { app_role: "admin", staff_role: null },
  "super user": { app_role: "admin", staff_role: "office staff" },
  veterinarian: { app_role: "staff", staff_role: "veterinarian" },
  "vet tech": { app_role: "staff", staff_role: "vet tech" },
  receptionist: { app_role: "staff", staff_role: "office staff" },
  "office staff": { app_role: "staff", staff_role: "office staff" },
  "pet owner": { app_role: "pet_owner", staff_role: null },
  // New direct values
  staff: { app_role: "staff", staff_role: null },
  pet_owner: { app_role: "pet_owner", staff_role: null },
};

let mongoServer;

// Start in-memory MongoDB and connect before all tests
beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

// Clear all collections between tests to ensure isolation
afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

// Disconnect and stop the in-memory server after all tests
afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

// ─── TEST HELPER ──────────────────────────────────────────────────────────────
// Creates a user directly in the database, bypassing the API.
// Accepts legacy role strings ("veterinarian", "super user", etc.) or new
// app_role values. When the mapped role requires a staff_role, a minimal
// Person record is also created so that passportConfig can attach staff_role
// to req.user during JWT verification.
export const createUserInDB = async (
  email,
  password,
  role = "admin",
  is_active = true,
) => {
  const { app_role, staff_role } = ROLE_MAP[role] ?? {
    app_role: role,
    staff_role: null,
  };
  const password_hash = await bcrypt.hash(password, 10);
  const user = await User.create({ email, password_hash, app_role, is_active });

  if (staff_role) {
    await Person.create({
      user_id: user._id,
      first_name: role,
      last_name: "Test",
      staff_role,
      created_by: user._id,
      updated_by: user._id,
    });
  }

  return user;
};
