import * as XLSX from "xlsx";

function sanitizeCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const str = String(value);
  if (/^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function exportToExcel({ rows, moduleName, sheetName = moduleName }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("No records available to export.");
  }

  const sanitizedRows = rows.map((row) => {
    const clean = {};
    for (const [key, val] of Object.entries(row)) {
      if (key === "_raw") continue;
      clean[key] = sanitizeCell(val);
    }
    return clean;
  });

  const headers = Object.keys(sanitizedRows[0]);
  const worksheet = XLSX.utils.json_to_sheet(sanitizedRows, { header: headers });

  worksheet["!cols"] = headers.map((header) => {
    const maxLen = Math.max(
      header.length,
      ...sanitizedRows.map((r) => String(r[header] ?? "").length),
    );
    return { wch: Math.min(40, Math.max(12, maxLen + 3)) };
  });

  worksheet["!views"] = [{ state: "frozen", ySplit: 1 }];

  const workbook = XLSX.utils.book_new();
  const safeSheetName = String(sheetName || "Data").replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Data";
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);

  const dateStr = new Date().toISOString().slice(0, 10);
  const safeModule = String(moduleName || "Export").replace(/[^a-zA-Z0-9_-]+/g, "_");
  XLSX.writeFile(workbook, `Gramya_${safeModule}_${dateStr}.xlsx`);
}
