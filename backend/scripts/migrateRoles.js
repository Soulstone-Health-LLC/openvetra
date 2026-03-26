/**
 * Migration: split user_role → app_role (User) + staff_role (Person)
 *
 * Usage:  node backend/scripts/migrateRoles.js
 *         (or: MONGO_URI=... node backend/scripts/migrateRoles.js)
 *
 * Safe to re-run — users that already have app_role are skipped.
 *
 * Mapping:
 *   admin        → app_role: "admin",     staff_role: null
 *   super user   → app_role: "admin",     staff_role: "office staff"
 *   veterinarian → app_role: "staff",     staff_role: "veterinarian"
 *   vet tech     → app_role: "staff",     staff_role: "vet tech"
 *   receptionist → app_role: "staff",     staff_role: "office staff"
 *   pet owner    → app_role: "pet_owner", staff_role: null
 *   (unknown)    → app_role: "pet_owner", staff_role: null  (with warning)
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("MONGO_URI environment variable is required.");
  process.exit(1);
}

const ROLE_MAP = {
  admin: { app_role: "admin", staff_role: null },
  "super user": { app_role: "admin", staff_role: "office staff" },
  veterinarian: { app_role: "staff", staff_role: "veterinarian" },
  "vet tech": { app_role: "staff", staff_role: "vet tech" },
  receptionist: { app_role: "staff", staff_role: "office staff" },
  "pet owner": { app_role: "pet_owner", staff_role: null },
};

async function migrate() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB.");

  const userCol = mongoose.connection.collection("users");
  const personCol = mongoose.connection.collection("persons");

  // Only process users that still have the legacy user_role field
  const cursor = userCol.find({ user_role: { $exists: true } });

  let migrated = 0;
  let skipped = 0;
  let warnings = 0;

  for await (const user of cursor) {
    const legacyRole = user.user_role;
    const mapping = ROLE_MAP[legacyRole];

    if (!mapping) {
      console.warn(
        `  WARN: unknown user_role "${legacyRole}" for user ${user._id} (${user.email}) — defaulting to pet_owner`,
      );
      warnings++;
    }

    const { app_role, staff_role } = mapping ?? {
      app_role: "pet_owner",
      staff_role: null,
    };

    // Update User: set app_role, remove legacy user_role
    await userCol.updateOne(
      { _id: user._id },
      { $set: { app_role }, $unset: { user_role: "" } },
    );

    // Update linked Person's staff_role if applicable
    if (staff_role) {
      const updateResult = await personCol.updateOne(
        { user_id: user._id },
        { $set: { staff_role } },
      );
      if (updateResult.matchedCount === 0) {
        console.warn(
          `  WARN: no Person profile found for user ${user._id} (${user.email}) — staff_role "${staff_role}" not set`,
        );
        warnings++;
      }
    }

    console.log(
      `  Migrated ${user.email}: "${legacyRole}" → app_role="${app_role}"${staff_role ? `, staff_role="${staff_role}"` : ""}`,
    );
    migrated++;
  }

  // Also fix any users that somehow have neither field (shouldn't happen, but safe fallback)
  const neitherResult = await userCol.updateMany(
    { user_role: { $exists: false }, app_role: { $exists: false } },
    { $set: { app_role: "pet_owner" } },
  );
  if (neitherResult.modifiedCount > 0) {
    console.log(
      `  Fixed ${neitherResult.modifiedCount} user(s) missing both fields → app_role="pet_owner"`,
    );
    skipped += neitherResult.modifiedCount;
  }

  await mongoose.disconnect();

  console.log("\nMigration complete.");
  console.log(`  Migrated : ${migrated}`);
  console.log(`  Fixed    : ${skipped}`);
  console.log(`  Warnings : ${warnings}`);

  if (warnings > 0) {
    process.exit(1);
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
