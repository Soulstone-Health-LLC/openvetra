import { describe, it, expect } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatCurrency,
  formatSpecies,
  formatActiveStatus,
  formatPhone,
} from "../utils/formatters.js";

// ─── formatDate ───────────────────────────────────────────────────────────────

describe("formatDate", () => {
  it("returns em-dash for null", () => {
    expect(formatDate(null)).toBe("—");
  });

  it("returns em-dash for undefined", () => {
    expect(formatDate(undefined)).toBe("—");
  });

  it("formats a valid ISO date string", () => {
    const result = formatDate("2024-06-15T00:00:00.000Z");
    // Should produce a short month date like "Jun 15, 2024" for en-US
    expect(result).toMatch(/jun/i);
    expect(result).toMatch(/15/);
    expect(result).toMatch(/2024/);
  });
});

// ─── formatDateTime ───────────────────────────────────────────────────────────

describe("formatDateTime", () => {
  it("returns em-dash for null", () => {
    expect(formatDateTime(null)).toBe("—");
  });

  it("returns em-dash for undefined", () => {
    expect(formatDateTime(undefined)).toBe("—");
  });

  it("formats a valid ISO datetime string", () => {
    const result = formatDateTime("2024-06-15T14:30:00.000Z");
    // Should contain date info
    expect(result.length).toBeGreaterThan(0);
    expect(result).not.toBe("—");
  });
});

// ─── formatCurrency ───────────────────────────────────────────────────────────

describe("formatCurrency", () => {
  it("returns em-dash for null", () => {
    expect(formatCurrency(null)).toBe("—");
  });

  it("returns em-dash for undefined", () => {
    expect(formatCurrency(undefined)).toBe("—");
  });

  it("formats zero as $0.00", () => {
    expect(formatCurrency(0)).toBe("$0.00");
  });

  it("formats a positive number with cents", () => {
    expect(formatCurrency(1234.5)).toBe("$1,234.50");
  });

  it("formats a whole number with .00 cents", () => {
    expect(formatCurrency(50)).toBe("$50.00");
  });
});

// ─── formatSpecies ────────────────────────────────────────────────────────────

describe("formatSpecies", () => {
  it("returns em-dash for null", () => {
    expect(formatSpecies(null)).toBe("—");
  });

  it("capitalizes 'canine'", () => {
    expect(formatSpecies("canine")).toBe("Canine");
  });

  it("capitalizes 'feline'", () => {
    expect(formatSpecies("feline")).toBe("Feline");
  });
});

// ─── formatActiveStatus ───────────────────────────────────────────────────────

describe("formatActiveStatus", () => {
  it("returns 'Active' for true", () => {
    expect(formatActiveStatus(true)).toBe("Active");
  });

  it("returns 'Inactive' for false", () => {
    expect(formatActiveStatus(false)).toBe("Inactive");
  });
});

// ─── formatPhone ──────────────────────────────────────────────────────────────

describe("formatPhone", () => {
  it("returns em-dash for null", () => {
    expect(formatPhone(null)).toBe("—");
  });

  it("returns em-dash for empty string", () => {
    expect(formatPhone("")).toBe("—");
  });

  it("formats a 10-digit number", () => {
    expect(formatPhone("5551234567")).toBe("(555) 123-4567");
  });

  it("returns raw value when it is not 10 digits", () => {
    const partial = "555123";
    const result = formatPhone(partial);
    // Not a standard format — should return as-is or a partial format
    expect(result).toBeTruthy();
    expect(result).not.toBe("—");
  });
});
