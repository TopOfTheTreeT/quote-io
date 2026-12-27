import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { bomCsv, buildBomExportRows, workbookBuffer, BOM_EXPORT_COLUMNS } from "@/lib/exports";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const url = new URL(request.url);
  const configId = url.searchParams.get("config");
  const format = url.searchParams.get("format") ?? "csv";
  if (!configId) return NextResponse.json({ error: "config is required" }, { status: 400 });

  const configuration = await prisma.configuration.findFirst({
    where: { id: configId, projectId: id },
    include: { project: { include: { sections: true } } },
  });
  if (!configuration) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const lines = await prisma.bomLine.findMany({
    where: { configurationId: configId },
    include: { component: true },
    orderBy: { tag: "asc" },
  });
  const rows = buildBomExportRows(lines, configuration.project.sections);
  const filename = `${configuration.project.name}-${configuration.name}-BOM`.replaceAll(/[^\w.-]+/g, "_");

  if (format === "xlsx") {
    const buffer = await workbookBuffer([{ name: "BOM", columns: BOM_EXPORT_COLUMNS, rows }]);
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      },
    });
  }

  return new NextResponse(bomCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
    },
  });
}
