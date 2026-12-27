import { writeFile } from "node:fs/promises";
import path from "node:path";
import { after } from "next/server";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canEditProjects } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { ensureLayoutDir, layoutMaxBytes } from "@/lib/layout-storage";
import { processLayoutRevision } from "@/lib/layout-convert";

export const maxDuration = 120;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const layout = await prisma.layoutRevision.findFirst({
    where: { projectId: id, isActive: true },
    include: {
      markers: { include: { section: true, placedBy: true } },
      uploadedBy: true,
    },
  });
  return NextResponse.json({ layout });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canEditProjects(user.role)) {
    return NextResponse.json({ error: "Editor role required" }, { status: 403 });
  }
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "STEP file is required" }, { status: 400 });
  }
  const filename = file.name || "layout.step";
  if (!/\.(stp|step)$/i.test(filename)) {
    return NextResponse.json({ error: "Upload a STEP file (.stp or .step)" }, { status: 400 });
  }
  if (file.size > layoutMaxBytes()) {
    return NextResponse.json(
      { error: `File exceeds the ${process.env.LAYOUT_UPLOAD_MAX_MB ?? 150} MB limit` },
      { status: 400 },
    );
  }

  const previous = await prisma.layoutRevision.findFirst({
    where: { projectId: id, isActive: true },
    include: { markers: true },
    orderBy: { revision: "desc" },
  });
  const revision = (previous?.revision ?? 0) + 1;
  const dir = await ensureLayoutDir(id, revision);
  const originalPath = path.join(dir, filename.replaceAll(/[^\w.\-]+/g, "_"));
  await writeFile(originalPath, Buffer.from(await file.arrayBuffer()));

  if (previous) {
    await prisma.layoutRevision.update({
      where: { id: previous.id },
      data: { isActive: false },
    });
  }

  const layout = await prisma.layoutRevision.create({
    data: {
      projectId: id,
      revision,
      filename,
      originalPath,
      status: "PENDING",
      notes: String(formData.get("notes") ?? "") || null,
      uploadedById: user.id,
      isActive: true,
    },
  });

  if (previous?.markers.length) {
    await prisma.sectionMarker.createMany({
      data: previous.markers.map((marker) => ({
        layoutRevisionId: layout.id,
        sectionId: marker.sectionId,
        x: marker.x,
        y: marker.y,
        z: marker.z,
        normalX: marker.normalX,
        normalY: marker.normalY,
        normalZ: marker.normalZ,
        placedById: marker.placedById,
        placedAt: marker.placedAt,
      })),
    });
  }

  await writeAuditLog({
    actorId: user.id,
    action: "LAYOUT_UPLOAD",
    entityType: "LayoutRevision",
    entityId: layout.id,
    detail: filename,
  });

  after(() => processLayoutRevision(layout.id));
  return NextResponse.json({
    layoutId: layout.id,
    revision,
    status: "PENDING",
    warning: previous
      ? "A new layout revision was created. Existing markers were copied in model coordinates; confirm scale and origin."
      : null,
  });
}
