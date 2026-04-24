/**
 * Shared formatting utilities.
 */

/** Format a date string as locale-aware date (e.g. "Jan 5, 2025") */
export const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

/** Format a date string as locale-aware date + time (e.g. "Jan 5, 2025, 3:30 PM") */
export const formatDateTime = (date) =>
  date
    ? new Date(date).toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

/** Format a number as USD currency (e.g. "$1,234.50") */
export const formatCurrency = (amount) =>
  amount != null
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(amount)
    : "—";

/** Capitalise a species name */
export const formatSpecies = (species) =>
  species
    ? species.charAt(0).toUpperCase() + species.slice(1).toLowerCase()
    : "—";

/** Return "Active" or "Inactive" badge text from a boolean */
export const formatActiveStatus = (active) => (active ? "Active" : "Inactive");

/**
 * Format a US phone number as (XXX) XXX-XXXX.
 * Accepts raw digit strings (e.g. "5551234567") or already-formatted strings.
 * Returns "—" for empty/null values; returns partial digits as-is for legacy data.
 */
export const formatPhone = (raw) => {
  if (!raw) return "—";
  const digits = String(raw).replace(/\D/g, "").slice(0, 10);
  if (digits.length === 0) return "—";
  if (digits.length === 10)
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  return digits;
};
