"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireEditor } from "@/lib/access";
import { writeAuditLog } from "@/lib/audit";

export async function placeMarkerAction(formData: FormData) {
  const user = await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const layoutRevisionId = String(formData.get("layoutRevisionId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  const markerId = String(formData.get("markerId") ?? "");
  const x = Number(formData.get("x"));
  const y = Number(formData.get("y"));
  const z = Number(formData.get("z"));
  if (![x, y, z].every(Number.isFinite)) throw new Error("Marker coordinates are required");

  const layout = await prisma.layoutRevision.findFirst({
    where: { id: layoutRevisionId, projectId, isActive: true, status: "READY" },
  });
  if (!layout) throw new Error("Active layout is not ready");
  const section = await prisma.section.findFirst({ where: { id: sectionId, projectId } });
  if (!section) throw new Error("Section not found");
  if (section.parentId) throw new Error("Layout tags can be placed on top-level sections only");

  const data = {
    layoutRevisionId,
    sectionId,
    x,
    y,
    z,
    normalX: optionalNumber(formData.get("normalX")),
    normalY: optionalNumber(formData.get("normalY")),
    normalZ: optionalNumber(formData.get("normalZ")),
    placedById: user.id,
  };

  if (markerId) {
    await prisma.sectionMarker.update({ where: { id: markerId }, data });
  } else {
    await prisma.sectionMarker.create({ data });
  }
  await writeAuditLog({
    actorId: user.id,
    action: markerId ? "MARKER_MOVE" : "MARKER_PLACE",
    entityType: "SectionMarker",
    entityId: markerId || sectionId,
    detail: section.name,
  });
  revalidatePath(`/projects/${projectId}/layout`);
}

export async function deleteMarkerAction(formData: FormData) {
  const user = await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const id = String(formData.get("id") ?? "");
  await prisma.sectionMarker.delete({ where: { id } });
  await writeAuditLog({
    actorId: user.id,
    action: "MARKER_DELETE",
    entityType: "SectionMarker",
    entityId: id,
  });
  revalidatePath(`/projects/${projectId}/layout`);
}

function optionalNumber(value: FormDataEntryValue | null) {
  if (value == null || String(value).trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
