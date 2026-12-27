import { parseCsv } from "@/lib/csv-parse";
import { APPROVAL_STATUSES } from "@/lib/constants";

export const CATALOG_IMPORT_COLUMNS = [
  "manufacturer",
  "mpn",
  "description",
  "category",
  "uom",
  "listPrice",
  "leadTimeDays",
  "datasheetUrl",
  "imageUrl",
  "internalPartNumber",
  "approvalStatus",
  "notes",
] as const;

export type CatalogImportRow = {
  manufacturer: string;
  mpn: string;
  description: string;
  category: string;
  uom: string;
  listPrice: number | null;
  leadTimeDays: number | null;
  datasheetUrl: string | null;
  imageUrl: string | null;
  internalPartNumber: string | null;
  approvalStatus: (typeof APPROVAL_STATUSES)[number];
  notes: string | null;
};

export function parseCatalogCsv(text: string) {
  const table = parseCsv(text.replace(/^\uFEFF/, ""));
  const errors: string[] = [];
  if (!table.length) return { rows: [] as CatalogImportRow[], errors: ["CSV is empty"] };
  const header = table[0].map((column) => column.trim());
  for (const column of ["manufacturer", "mpn", "description", "category"]) {
    if (!header.includes(column)) errors.push(`Missing required column ${column}`);
  }
  if (errors.length) return { rows: [] as CatalogImportRow[], errors };

  const rows: CatalogImportRow[] = [];
  table.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const record = Object.fromEntries(header.map((column, columnIndex) => [column, cells[columnIndex]?.trim() ?? ""]));
    if (!record.manufacturer || !record.mpn || !record.description || !record.category) {
      errors.push(`Row ${line}: manufacturer, MPN, description, and category are required`);
      return;
    }
    const approval = (record.approvalStatus || "DRAFT").toUpperCase();
    if (!APPROVAL_STATUSES.includes(approval as (typeof APPROVAL_STATUSES)[number])) {
      errors.push(`Row ${line}: approvalStatus must be DRAFT, APPROVED, or DEPRECATED`);
      return;
    }
    const listPrice = record.listPrice ? Number(record.listPrice) : null;
    const leadTimeDays = record.leadTimeDays ? Number(record.leadTimeDays) : null;
    if (record.listPrice && !Number.isFinite(listPrice)) {
      errors.push(`Row ${line}: listPrice must be a number`);
      return;
    }
    if (record.leadTimeDays && !Number.isFinite(leadTimeDays)) {
      errors.push(`Row ${line}: leadTimeDays must be a number`);
      return;
    }
    rows.push({
      manufacturer: record.manufacturer,
      mpn: record.mpn,
      description: record.description,
      category: record.category,
      uom: record.uom || "ea",
      listPrice,
      leadTimeDays,
      datasheetUrl: record.datasheetUrl || null,
      imageUrl: record.imageUrl || null,
      internalPartNumber: record.internalPartNumber || null,
      approvalStatus: approval as (typeof APPROVAL_STATUSES)[number],
      notes: record.notes || null,
    });
  });
  return { rows, errors };
}
