/**
 * Seed script — creates the initial admin user and optionally demo data.
 *
 * Usage (inside the running backend container):
 *   npm run seed
 *
 * Or via Makefile:
 *   make seed
 *
 * Reads credentials from environment variables:
 *   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME, ADMIN_LAST_NAME
 */

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config({ path: "./.env" });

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

// Inline the schema references so we don't pull in the full app graph
const { Schema, model } = mongoose;

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    password_hash: { type: String, required: true },
    is_active: { type: Boolean, default: true },
    user_role: { type: String, default: "pet owner" },
  },
  { timestamps: true },
);
const User = mongoose.models.User ?? model("User", userSchema);

const personSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User" },
    first_name: { type: String, required: true },
    last_name: { type: String, required: true },
  },
  { timestamps: true },
);
const Person = mongoose.models.Person ?? model("Person", personSchema);

try {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB");

  // ── Admin user ────────────────────────────────────────────────────────────
  const existing = await User.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    console.log(`Admin user already exists: ${ADMIN_EMAIL}`);
  } else {
    const password_hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const user = await User.create({
      email: ADMIN_EMAIL,
      password_hash,
      is_active: true,
      user_role: "admin",
    });

    await Person.create({
      user_id: user._id,
      first_name: ADMIN_FIRST_NAME,
      last_name: ADMIN_LAST_NAME,
    });

    console.log(`Admin user created: ${ADMIN_EMAIL}`);
  }

  console.log("Seed complete.");
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exit(1);
} finally {
  await mongoose.disconnect();
}
