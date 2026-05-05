// ─── CSV EXPORT ───────────────────────────────────────────────────────────────
// Generates an RFC 4180-compliant CSV file and triggers a browser download.

const escapeField = (value) => {
  if (value == null) return "";
  const str = String(value);
  // Quote fields containing commas, double-quotes, or newlines
  if (str.includes('"') || str.includes(",") || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * exportToCsv
 *
 * @param {Array<{ key: string, label: string }>} columns
 *   Column definitions. `label` is the header text; `key` maps to object fields.
 * @param {Array<object>} rows
 *   Flat array of data objects. Keys must match column `key` values.
 * @param {string} filename
 *   Desired filename without extension. Extension ".csv" is appended automatically.
 */
export const exportToCsv = (columns, rows, filename) => {
  const header = columns.map((c) => escapeField(c.label)).join(",");
  const body = rows
    .map((row) => columns.map((c) => escapeField(row[c.key])).join(","))
    .join("\r\n");

  const csv = [header, body].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * exportSectionsToCsv
 *
 * Exports multiple named sections into a single CSV file.
 * Each section is preceded by a header row with the section name.
 *
 * @param {Array<{ title: string, columns: Array<{ key, label }>, rows: Array<object> }>} sections
 * @param {string} filename
 */
export const exportSectionsToCsv = (sections, filename) => {
  const parts = sections.map(({ title, columns, rows }) => {
    const sectionHeader = `${escapeField(title)}`;
    const colHeader = columns.map((c) => escapeField(c.label)).join(",");
    const body = rows
      .map((row) => columns.map((c) => escapeField(row[c.key])).join(","))
      .join("\r\n");
    return [sectionHeader, colHeader, body].join("\r\n");
  });

  const csv = parts.join("\r\n\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
