import ExcelJS from "exceljs";
import { IO_TYPE_LABELS } from "@/lib/constants";
import {
  BOM_EXPORT_COLUMNS,
  IO_EXPORT_COLUMNS,
  RFQ_EXPORT_COLUMNS,
  RFQ_VENDOR_EXPORT_COLUMNS,
  MARKER_EXPORT_COLUMNS,
  COMPARE_EXPORT_COLUMNS,
  type BomExportRow,
  type IoExportRow,
  type RfqExportRow,
  type RfqVendorExportRow,
  type MarkerExportRow,
  type CompareExportRow,
} from "@/lib/export-columns";
import { toCsv } from "@/lib/csv";
import { sectionPath } from "@/lib/section-path";

type SectionLite = { id: string; name: string; parentId: string | null };

export type BomLineForExport = {
  tag: string | null;
  quantity: number;
  uom: string;
  notes: string | null;
  isCustom: boolean;
  customManufacturer: string | null;
  customMpn: string | null;
  customDescription: string | null;
  sectionId: string;
  sectionPath?: string;
  component: {
    id: string;
    manufacturer: string;
    mpn: string;
    description: string;
    listPrice: number | null;
    leadTimeDays: number | null;
  } | null;
};

export type IoPointForExport = {
  tag: string;
  type: keyof typeof IO_TYPE_LABELS | string;
  direction: string;
  dataType: string | null;
  description: string | null;
  notes: string | null;
  channelRef: string | null;
  sectionId: string;
  bomLine: {
    tag: string | null;
    isCustom: boolean;
    customMpn: string | null;
    component: { mpn: string } | null;
  } | null;
};

export function buildBomExportRows(
  lines: BomLineForExport[],
  sections: SectionLite[],
): BomExportRow[] {
  return lines.map((line) => {
    const manufacturer = line.isCustom
      ? (line.customManufacturer ?? "")
      : (line.component?.manufacturer ?? "");
    const mpn = line.isCustom ? (line.customMpn ?? "") : (line.component?.mpn ?? "");
    const description = line.isCustom
      ? (line.customDescription ?? "")
      : (line.component?.description ?? "");
    const unitPrice = line.component?.listPrice ?? "";
    const extended =
      typeof line.component?.listPrice === "number"
        ? Number((line.component.listPrice * line.quantity).toFixed(2))
        : "";
    return {
      SectionPath: line.sectionPath ?? sectionPath(line.sectionId, sections),
      Tag: line.tag ?? "",
      Manufacturer: manufacturer,
      MPN: mpn,
      Description: description,
      Quantity: line.quantity,
      UOM: line.uom,
      CatalogId: line.component?.id ?? "",
      CustomLineFlag: line.isCustom ? "Yes" : "No",
      UnitPrice: unitPrice,
      ExtendedPrice: extended,
      LeadTimeDays: line.component?.leadTimeDays ?? "",
      Notes: line.notes ?? "",
    };
  });
}

export function buildIoExportRows(
  points: IoPointForExport[],
  sections: SectionLite[],
): IoExportRow[] {
  return points.map((point) => {
    const assigned = Boolean(point.bomLine);
    const deviceMpn = point.bomLine
      ? point.bomLine.isCustom
        ? (point.bomLine.customMpn ?? "")
        : (point.bomLine.component?.mpn ?? "")
      : "";
    return {
      SectionPath: sectionPath(point.sectionId, sections),
      IOTag: point.tag,
      Type: IO_TYPE_LABELS[point.type as keyof typeof IO_TYPE_LABELS] ?? point.type,
      Direction: point.direction,
      DataType: point.dataType ?? "",
      Description: point.description ?? "",
      DeviceAssigned: assigned ? "Yes" : "No",
      DeviceTag: point.bomLine?.tag ?? "",
      DeviceMPN: deviceMpn,
      ChannelRef: point.channelRef ?? "",
      Notes: point.notes ?? "",
    };
  });
}

export function buildRfqIoExportRows(
  points: Array<{
    sectionPath: string;
    tag: string;
    type: string;
    direction: string;
    dataType: string | null;
    description: string | null;
    deviceAssigned: boolean;
    deviceTag: string | null;
    deviceMpn: string | null;
    channelRef: string | null;
    notes: string | null;
  }>,
): IoExportRow[] {
  return points.map((point) => ({
    SectionPath: point.sectionPath,
    IOTag: point.tag,
    Type: IO_TYPE_LABELS[point.type as keyof typeof IO_TYPE_LABELS] ?? point.type,
    Direction: point.direction,
    DataType: point.dataType ?? "",
    Description: point.description ?? "",
    DeviceAssigned: point.deviceAssigned ? "Yes" : "No",
    DeviceTag: point.deviceTag ?? "",
    DeviceMPN: point.deviceMpn ?? "",
    ChannelRef: point.channelRef ?? "",
    Notes: point.notes ?? "",
  }));
}

export function buildRfqExportRows(
  bomRows: BomExportRow[],
  meta: {
    vendorName: string;
    projectName: string;
    configurationName: string;
    rfqDate: string;
    requestedBy: string;
    quoteByDate: string;
    incoterms: string;
    scopeNotes: string;
    included: boolean[];
  },
): RfqExportRow[] {
  return bomRows.map((row, index) => ({
    ...row,
    ProductName: "QuoteIO",
    VendorName: meta.vendorName,
    ProjectName: meta.projectName,
    ConfigurationName: meta.configurationName,
    RFQDate: meta.rfqDate,
    RequestedBy: meta.requestedBy,
    QuoteByDate: meta.quoteByDate,
    Incoterms: meta.incoterms,
    ScopeNotes: meta.scopeNotes,
    IncludedOnRFQ: meta.included[index] === false ? "No" : "Yes",
  }));
}

export function toVendorRfqRows(rows: RfqExportRow[]): RfqVendorExportRow[] {
  return rows.map((row) => ({
    SectionPath: row.SectionPath,
    Tag: row.Tag,
    Manufacturer: row.Manufacturer,
    MPN: row.MPN,
    Description: row.Description,
    Quantity: row.Quantity,
    UOM: row.UOM,
    CustomLineFlag: row.CustomLineFlag,
    Notes: row.Notes,
    ProductName: row.ProductName,
    VendorName: row.VendorName,
    ProjectName: row.ProjectName,
    ConfigurationName: row.ConfigurationName,
    RFQDate: row.RFQDate,
    RequestedBy: row.RequestedBy,
    QuoteByDate: row.QuoteByDate,
    Incoterms: row.Incoterms,
    ScopeNotes: row.ScopeNotes,
  }));
}

export function rfqSnapshotToBomExport(line: {
  sectionPath: string;
  tag: string | null;
  manufacturer: string;
  mpn: string;
  description: string;
  quantity: number;
  uom: string;
  catalogId: string | null;
  isCustom: boolean;
  unitPrice: number | null;
  leadTimeDays: number | null;
  notes: string | null;
}): BomLineForExport {
  return {
    tag: line.tag,
    quantity: line.quantity,
    uom: line.uom,
    notes: line.notes,
    isCustom: line.isCustom,
    customManufacturer: line.isCustom ? line.manufacturer : null,
    customMpn: line.isCustom ? line.mpn : null,
    customDescription: line.isCustom ? line.description : null,
    sectionId: "",
    sectionPath: line.sectionPath,
    component: line.isCustom
      ? null
      : {
          id: line.catalogId ?? "",
          manufacturer: line.manufacturer,
          mpn: line.mpn,
          description: line.description,
          listPrice: line.unitPrice,
          leadTimeDays: line.leadTimeDays,
        },
  };
}

export function bomCsv(rows: BomExportRow[]) {
  return toCsv(BOM_EXPORT_COLUMNS, rows);
}

export function ioCsv(rows: IoExportRow[]) {
  return toCsv(IO_EXPORT_COLUMNS, rows);
}

export function rfqCsv(rows: RfqExportRow[]) {
  return toCsv(RFQ_EXPORT_COLUMNS, rows);
}

export function rfqVendorCsv(rows: RfqVendorExportRow[]) {
  return toCsv(RFQ_VENDOR_EXPORT_COLUMNS, rows);
}

export function markerCsv(rows: MarkerExportRow[]) {
  return toCsv(MARKER_EXPORT_COLUMNS, rows);
}

export function compareCsv(rows: CompareExportRow[]) {
  return toCsv(COMPARE_EXPORT_COLUMNS, rows);
}

export async function workbookBuffer(
  sheets: Array<{ name: string; columns: readonly string[]; rows: Array<Record<string, string | number>> }>,
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "QuoteIO";
  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name);
    worksheet.addRow([...sheet.columns]);
    for (const row of sheet.rows) {
      worksheet.addRow(sheet.columns.map((column) => row[column] ?? ""));
    }
    worksheet.getRow(1).font = { bold: true };
    worksheet.columns.forEach((column) => {
      column.width = 18;
    });
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export {
  BOM_EXPORT_COLUMNS,
  IO_EXPORT_COLUMNS,
  RFQ_EXPORT_COLUMNS,
  RFQ_VENDOR_EXPORT_COLUMNS,
  MARKER_EXPORT_COLUMNS,
  COMPARE_EXPORT_COLUMNS,
};
