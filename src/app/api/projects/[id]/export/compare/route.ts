import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { compareCsv, workbookBuffer, COMPARE_EXPORT_COLUMNS } from "@/lib/exports";

function lineKey(line: {
  isCustom: boolean;
  customMpn: string | null;
  tag: string | null;
  component: { manufacturer: string; mpn: string } | null;
}) {
  if (line.isCustom) return `custom:${line.customMpn ?? ""}:${line.tag ?? ""}`;
  return `${line.component?.manufacturer ?? ""}:${line.component?.mpn ?? ""}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const format = new URL(request.url).searchParams.get("format") ?? "csv";
  const configs = await prisma.configuration.findMany({
    where: { projectId: id },
    include: { bomLines: { include: { component: true } }, project: true },
    orderBy: { createdAt: "asc" },
  });
  if (!configs.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const baseline = configs.find((configuration) => configuration.isBaseline) ?? configs[0];
  const keys = new Set<string>();
  for (const configuration of configs) {
    for (const line of configuration.bomLines) keys.add(lineKey(line));
  }

  const rows = [...keys].sort().flatMap((key) =>
    configs.map((configuration) => {
      const qty = configuration.bomLines
        .filter((line) => lineKey(line) === key)
        .reduce((sum, line) => sum + line.quantity, 0);
      const baseQty = baseline.bomLines
        .filter((line) => lineKey(line) === key)
        .reduce((sum, line) => sum + line.quantity, 0);
      let change = "same";
      if (configuration.id !== baseline.id) {
        if (baseQty === 0 && qty > 0) change = "added";
        else if (baseQty > 0 && qty === 0) change = "removed";
        else if (qty !== baseQty) change = "changed";
      }
      return {
        PartKey: key,
        Change: change,
        BaselineQty: baseQty,
        Configuration: configuration.name,
        Quantity: qty,
      };
    }),
  );

  const filename = `${configs[0].project.name}-compare`.replaceAll(/[^\w.-]+/g, "_");
  if (format === "xlsx") {
    const buffer = await workbookBuffer([{ name: "Compare", columns: COMPARE_EXPORT_COLUMNS, rows }]);
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      },
    });
  }
  return new NextResponse(compareCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
    },
  });
}
