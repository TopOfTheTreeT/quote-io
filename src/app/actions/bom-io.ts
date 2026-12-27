"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireEditor } from "@/lib/access";
import { canAddCustomBomLine } from "@/lib/rbac";
import type { IoDirection, IoType } from "@/generated/prisma/client";

function text(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value.length ? value : null;
}

export async function addCatalogBomLineAction(formData: FormData) {
  await requireEditor();
  const configurationId = String(formData.get("configurationId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  const componentId = String(formData.get("componentId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  const component = await prisma.component.findUnique({ where: { id: componentId } });
  if (!component) throw new Error("Catalog component not found");
  if (component.approvalStatus === "DEPRECATED") {
    throw new Error("Deprecated parts cannot be added to new BOM lines");
  }
  if (component.approvalStatus !== "APPROVED") {
    throw new Error("Only approved catalog components can be added");
  }
  await prisma.bomLine.create({
    data: {
      configurationId,
      sectionId,
      componentId,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      uom: component.uom,
      tag: text(formData, "tag"),
      notes: text(formData, "notes"),
    },
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function addCustomBomLineAction(formData: FormData) {
  const user = await requireEditor();
  if (!canAddCustomBomLine(user.role)) throw new Error("Custom lines require Engineer or Admin");
  const configurationId = String(formData.get("configurationId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  await prisma.bomLine.create({
    data: {
      configurationId,
      sectionId: String(formData.get("sectionId") ?? ""),
      isCustom: true,
      customManufacturer: text(formData, "manufacturer"),
      customMpn: text(formData, "mpn"),
      customDescription: String(formData.get("description") ?? "").trim(),
      quantity: Number(formData.get("quantity") ?? 1) || 1,
      uom: String(formData.get("uom") ?? "ea") || "ea",
      tag: text(formData, "tag"),
      notes: text(formData, "notes"),
    },
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function updateBomLineAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  await prisma.bomLine.update({
    where: { id },
    data: {
      quantity: Number(formData.get("quantity") ?? 1) || 1,
      tag: text(formData, "tag"),
      notes: text(formData, "notes"),
      ...(sectionId ? { sectionId } : {}),
    },
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteBomLineAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  await prisma.ioPoint.updateMany({ where: { bomLineId: id }, data: { bomLineId: null } });
  await prisma.bomLine.delete({ where: { id } });
  revalidatePath(`/projects/${projectId}`);
}

export async function saveIoPointAction(formData: FormData) {
  await requireEditor();
  const id = text(formData, "id");
  const projectId = String(formData.get("projectId") ?? "");
  const data = {
    configurationId: String(formData.get("configurationId") ?? ""),
    sectionId: String(formData.get("sectionId") ?? ""),
    type: String(formData.get("type") ?? "DI") as IoType,
    tag: String(formData.get("tag") ?? "").trim(),
    direction: String(formData.get("direction") ?? "INPUT") as IoDirection,
    dataType: text(formData, "dataType"),
    description: text(formData, "description"),
    notes: text(formData, "notes"),
    bomLineId: text(formData, "bomLineId"),
    channelRef: text(formData, "channelRef"),
  };
  if (!data.tag) throw new Error("IO tag is required");
  if (id) await prisma.ioPoint.update({ where: { id }, data });
  else await prisma.ioPoint.create({ data });
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteIoPointAction(formData: FormData) {
  await requireEditor();
  await prisma.ioPoint.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath(`/projects/${String(formData.get("projectId") ?? "")}`);
}
