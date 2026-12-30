/** Quotes a value for CSV. A leading = + - or @ in text would be run as a formula by Excel. */
const cell = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = String(value);
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

/**
 * Downloads rows as a CSV file that opens in Excel or Google Sheets.
 * @param {string} name file name without the extension; today's date is added
 * @param {{ label: string, value: (row: any) => any }[]} columns
 * @param {any[]} rows
 */
export function exportCsv(name, columns, rows) {
  const lines = [columns.map((c) => cell(c.label)), ...rows.map((row) => columns.map((c) => cell(c.value(row))))];
  // The BOM makes Excel read names with accents correctly
  const blob = new Blob(["\uFEFF" + lines.map((l) => l.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${name} ${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
