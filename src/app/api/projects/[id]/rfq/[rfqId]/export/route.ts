import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { zipStore } from "@/lib/zip";
import { rfqLineEligible } from "@/lib/rfq-eligibility";
import { writeAuditLog } from "@/lib/audit";
import {
  IO_EXPORT_COLUMNS,
  RFQ_EXPORT_COLUMNS,
  buildBomExportRows,
  buildIoExportRows,
  buildRfqExportRows,
  rfqCsv,
  rfqSnapshotToBomExport,
  workbookBuffer,
} from "@/lib/exports";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; rfqId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, rfqId } = await params;
  const format = new URL(request.url).searchParams.get("format") ?? "csv";

  const rfq = await prisma.rfq.findFirst({
    where: { id: rfqId, projectId: id },
    include: {
      vendor: true,
      requestedBy: true,
      project: { include: { sections: true } },
      configuration: true,
      lines: true,
    },
  });
  if (!rfq) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const bomRows = buildBomExportRows(
    rfq.lines.map((line) => rfqSnapshotToBomExport(line)),
    rfq.project.sections,
  );
  const rfqRows = buildRfqExportRows(bomRows, {
    vendorName: rfq.vendor.name,
    projectName: rfq.project.name,
    configurationName: rfq.configuration.name,
    rfqDate: rfq.createdAt.toISOString().slice(0, 10),
    requestedBy: rfq.requestedBy.name,
    quoteByDate: rfq.quoteByDate?.toISOString().slice(0, 10) ?? "",
    incoterms: rfq.incoterms ?? "",
    scopeNotes: rfq.scopeNotes ?? "",
    included: rfq.lines.map((line) => rfqLineEligible(line, user.role)),
  });

  const ioPoints =
    rfq.ioMode === "NONE"
      ? []
      : await prisma.ioPoint.findMany({
          where: { configurationId: rfq.configurationId },
          include: { bomLine: { include: { component: true } } },
        });
  const ioRows = buildIoExportRows(ioPoints, rfq.project.sections);
  const ioExportRows =
    rfq.ioMode === "SUMMARY"
      ? Object.entries(
          ioRows.reduce<Record<string, number>>((acc, row) => {
            const key = String(row.Type);
            acc[key] = (acc[key] ?? 0) + 1;
            return acc;
          }, {}),
        ).map(([type, count]) => ({
          SectionPath: "",
          IOTag: `${count} points`,
          Type: type,
          Direction: "",
          DataType: "",
          Description: "Summary",
          DeviceAssigned: "",
          DeviceTag: "",
          DeviceMPN: "",
          ChannelRef: "",
          Notes: "",
        }))
      : ioRows;

  const filename = `QuoteIO-RFQ-${rfq.vendor.name}-${rfq.configuration.name}`.replaceAll(/[^\w.-]+/g, "_");

  await writeAuditLog({
    actorId: user.id,
    action: "RFQ_EXPORT",
    entityType: "Rfq",
    entityId: rfq.id,
    detail: `${format} ${rfq.vendor.name}`,
  });

  if (format === "xlsx") {
    const sheets = [
      { name: "RFQ", columns: RFQ_EXPORT_COLUMNS, rows: rfqRows },
      ...(rfq.ioMode === "NONE"
        ? []
        : [{ name: "IO", columns: IO_EXPORT_COLUMNS, rows: ioExportRows }]),
    ];
    const buffer = await workbookBuffer(sheets);
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      },
    });
  }

  if (rfq.ioMode === "NONE") {
    return new NextResponse(rfqCsv(rfqRows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.csv"`,
      },
    });
  }

  const zip = zipStore([
    { name: `${filename}-BOM.csv`, data: rfqCsv(rfqRows) },
    { name: `${filename}-IO.csv`, data: toCsv(IO_EXPORT_COLUMNS, ioExportRows) },
  ]);
  return new NextResponse(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}.zip"`,
    },
  });
}
