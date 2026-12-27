import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { markerCsv } from "@/lib/exports";
import { MARKER_EXPORT_COLUMNS } from "@/lib/export-columns";
import { sectionPath } from "@/lib/section-path";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: { sections: true },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const layout = await prisma.layoutRevision.findFirst({
    where: { projectId: id, isActive: true },
    include: { markers: { include: { section: true, placedBy: true } } },
  });
  const rows = (layout?.markers ?? []).map((marker) => ({
    ProjectName: project.name,
    LayoutRevision: layout?.revision ?? "",
    SectionPath: sectionPath(marker.sectionId, project.sections),
    SectionId: marker.sectionId,
    MarkerId: marker.id,
    Label: marker.section.name,
    X: marker.x,
    Y: marker.y,
    Z: marker.z,
    NormalX: marker.normalX ?? "",
    NormalY: marker.normalY ?? "",
    NormalZ: marker.normalZ ?? "",
    PlacedBy: marker.placedBy.name,
    PlacedAt: marker.placedAt.toISOString(),
  }));
  void MARKER_EXPORT_COLUMNS;
  const filename = `${project.name}-markers`.replaceAll(/[^\w.-]+/g, "_");
  return new NextResponse(markerCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
    },
  });
}
