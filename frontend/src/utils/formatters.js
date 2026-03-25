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
