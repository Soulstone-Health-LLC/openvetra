import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/userModel.js";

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
// Use this in test beforeEach blocks to create admin/staff accounts that cannot
// be created through the public /register endpoint.
export const createUserInDB = async (
  email,
  password,
  user_role = "admin",
  is_active = true,
) => {
  const password_hash = await bcrypt.hash(password, 10);
  return User.create({ email, password_hash, user_role, is_active });
};
