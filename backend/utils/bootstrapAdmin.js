import bcrypt from "bcryptjs";
import User from "../models/userModel.js";
import Person from "../models/personModel.js";
import logger from "./logger.js";

const BCRYPT_ROUNDS = 10;

/**
 * Creates the initial admin user on first run.
 *
 * Runs only when no admin users exist in the database.  If an admin account is
 * already present the function returns immediately without making any changes.
 *
 * Required env vars: ADMIN_EMAIL, ADMIN_PASSWORD
 * Optional env vars: ADMIN_FIRST_NAME (default "Admin"), ADMIN_LAST_NAME (default "User")
 */
export async function bootstrapAdmin() {
  const adminCount = await User.countDocuments({ app_role: "admin" });
  if (adminCount > 0) {
    logger.info("Admin user already exists, skipping bootstrap");
    return;
  }

  const {
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    ADMIN_FIRST_NAME = "Admin",
    ADMIN_LAST_NAME = "User",
  } = process.env;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    logger.warn(
      "No admin user found in the database and ADMIN_EMAIL / ADMIN_PASSWORD are not set. " +
        "The application will start without an admin account. " +
        "Set these environment variables and restart, or create an admin manually.",
    );
    return;
  }

  const password_hash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_ROUNDS);

  const user = new User({
    email: ADMIN_EMAIL,
    password_hash,
    is_active: true,
    app_role: "admin",
  });
  await user.save();

  await Person.create({
    user_id: user._id,
    first_name: ADMIN_FIRST_NAME,
    last_name: ADMIN_LAST_NAME,
    is_active: true,
  });

  logger.info({ message: "Admin user bootstrapped", email: ADMIN_EMAIL });
}
