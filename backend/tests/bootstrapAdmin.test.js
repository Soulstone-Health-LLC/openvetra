import mongoose from "mongoose";
import User from "../models/userModel.js";
import Person from "../models/personModel.js";
import { bootstrapAdmin } from "../utils/bootstrapAdmin.js";

// Helper: set env vars and restore after each test
const withEnv = (vars) => {
  const original = {};
  beforeEach(() => {
    for (const [k, v] of Object.entries(vars)) {
      original[k] = process.env[k];
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }
  });
  afterEach(() => {
    for (const k of Object.keys(vars)) {
      if (original[k] === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = original[k];
      }
    }
  });
};

// ─── bootstrapAdmin() ────────────────────────────────────────────────────────

describe("bootstrapAdmin()", () => {
  describe("fresh database — no admin users exist", () => {
    withEnv({
      ADMIN_EMAIL: "bootstrap@example.com",
      ADMIN_PASSWORD: "BootstrapPass1!",
      ADMIN_FIRST_NAME: "Boot",
      ADMIN_LAST_NAME: "Strap",
    });

    it("creates one User with app_role admin", async () => {
      await bootstrapAdmin();
      const users = await User.find({ app_role: "admin" });
      expect(users).toHaveLength(1);
      expect(users[0].email).toBe("bootstrap@example.com");
    });

    it("sets is_active to true on the created user", async () => {
      await bootstrapAdmin();
      const user = await User.findOne({ app_role: "admin" });
      expect(user.is_active).toBe(true);
    });

    it("stores a hashed password, not the plain-text value", async () => {
      await bootstrapAdmin();
      const user = await User.findOne({ app_role: "admin" });
      expect(user.password_hash).not.toBe("BootstrapPass1!");
      expect(user.password_hash).toMatch(/^\$2[aby]\$/);
    });

    it("creates a companion Person record with correct name", async () => {
      await bootstrapAdmin();
      const user = await User.findOne({ app_role: "admin" });
      const person = await Person.findOne({ user_id: user._id });
      expect(person).not.toBeNull();
      expect(person.first_name).toBe("Boot");
      expect(person.last_name).toBe("Strap");
    });

    it("links the Person record to the correct User id", async () => {
      await bootstrapAdmin();
      const user = await User.findOne({ app_role: "admin" });
      const person = await Person.findOne({ user_id: user._id });
      expect(person.user_id.toString()).toBe(user._id.toString());
    });

    it("defaults first/last name to Admin/User when env vars are absent", async () => {
      delete process.env.ADMIN_FIRST_NAME;
      delete process.env.ADMIN_LAST_NAME;
      await bootstrapAdmin();
      const user = await User.findOne({ app_role: "admin" });
      const person = await Person.findOne({ user_id: user._id });
      expect(person.first_name).toBe("Admin");
      expect(person.last_name).toBe("User");
    });
  });

  describe("admin user already exists", () => {
    withEnv({
      ADMIN_EMAIL: "second@example.com",
      ADMIN_PASSWORD: "AnotherPass1!",
    });

    it("does not create a second admin user", async () => {
      // Pre-seed an admin via the DB directly
      const hash = "$2b$10$hashedpasswordplaceholderXXXXXXXXXXXXXXXXXXXXXXXXX";
      const existing = await User.create({
        email: "existing.admin@example.com",
        password_hash: hash,
        app_role: "admin",
        is_active: true,
      });
      await Person.create({
        user_id: existing._id,
        first_name: "Existing",
        last_name: "Admin",
        is_active: true,
      });

      await bootstrapAdmin();

      const adminCount = await User.countDocuments({ app_role: "admin" });
      expect(adminCount).toBe(1);
    });

    it("does not create a Person record for the env-var admin", async () => {
      const hash = "$2b$10$hashedpasswordplaceholderXXXXXXXXXXXXXXXXXXXXXXXXX";
      const existing = await User.create({
        email: "existing.admin@example.com",
        password_hash: hash,
        app_role: "admin",
        is_active: true,
      });
      await Person.create({
        user_id: existing._id,
        first_name: "Existing",
        last_name: "Admin",
        is_active: true,
      });

      await bootstrapAdmin();

      const personCount = await Person.countDocuments({});
      expect(personCount).toBe(1); // only the pre-seeded one
    });
  });

  describe("missing environment variables on a fresh database", () => {
    withEnv({
      ADMIN_EMAIL: undefined,
      ADMIN_PASSWORD: undefined,
    });

    it("does not throw", async () => {
      await expect(bootstrapAdmin()).resolves.toBeUndefined();
    });

    it("does not create any users", async () => {
      await bootstrapAdmin();
      const count = await User.countDocuments({});
      expect(count).toBe(0);
    });

    it("does not create any Person records", async () => {
      await bootstrapAdmin();
      const count = await Person.countDocuments({});
      expect(count).toBe(0);
    });
  });

  describe("idempotency — calling twice on a fresh database", () => {
    withEnv({
      ADMIN_EMAIL: "idempotent@example.com",
      ADMIN_PASSWORD: "IdempotentPass1!",
    });

    it("results in exactly one admin user after two calls", async () => {
      await bootstrapAdmin();
      await bootstrapAdmin();
      const count = await User.countDocuments({ app_role: "admin" });
      expect(count).toBe(1);
    });
  });
});
