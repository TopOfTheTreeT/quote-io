"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireEditor } from "@/lib/access";
import { canAddCustomBomLine } from "@/lib/rbac";
import { deviceCategoryNames, ioMappingWarnings } from "@/lib/io-mapping";
import {
  requireConfigurationBomLine,
  requireProjectBomLine,
  requireProjectConfiguration,
  requireProjectIoPoint,
  requireProjectSection,
} from "@/lib/scope";
import type { IoDirection, IoType } from "@/generated/prisma/client";

function text(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value.length ? value : null;
}

function positiveQuantity(value: FormDataEntryValue | null) {
  const quantity = Number(value ?? 1);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Quantity must be greater than zero");
  }
  return quantity;
}

export async function addCatalogBomLineAction(formData: FormData) {
  await requireEditor();
  const configurationId = String(formData.get("configurationId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  const componentId = String(formData.get("componentId") ?? "");
  await requireProjectConfiguration(projectId, configurationId);
  await requireProjectSection(projectId, sectionId);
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
      quantity: positiveQuantity(formData.get("quantity")),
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
  const sectionId = String(formData.get("sectionId") ?? "");
  await requireProjectConfiguration(projectId, configurationId);
  await requireProjectSection(projectId, sectionId);
  const description = String(formData.get("description") ?? "").trim();
  if (!description) throw new Error("Custom line description is required");
  await prisma.bomLine.create({
    data: {
      configurationId,
      sectionId,
      isCustom: true,
      customManufacturer: text(formData, "manufacturer"),
      customMpn: text(formData, "mpn"),
      customDescription: description,
      quantity: positiveQuantity(formData.get("quantity")),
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
  const configurationId = String(formData.get("configurationId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  if (configurationId) await requireProjectConfiguration(projectId, configurationId);
  const line = configurationId
    ? await requireConfigurationBomLine(configurationId, id)
    : await prisma.bomLine.findUnique({ where: { id } });
  if (!line) throw new Error("BOM line not found");
  if (sectionId) await requireProjectSection(projectId, sectionId);
  await prisma.bomLine.update({
    where: { id },
    data: {
      quantity: positiveQuantity(formData.get("quantity")),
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
  await requireProjectBomLine(projectId, id);
  await prisma.ioPoint.updateMany({ where: { bomLineId: id }, data: { bomLineId: null } });
  await prisma.bomLine.delete({ where: { id } });
  revalidatePath(`/projects/${projectId}`);
}

export async function saveIoPointAction(formData: FormData) {
  await requireEditor();
  const id = text(formData, "id");
  const projectId = String(formData.get("projectId") ?? "");
  const configurationId = String(formData.get("configurationId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  await requireProjectConfiguration(projectId, configurationId);
  await requireProjectSection(projectId, sectionId);
  const bomLineId = text(formData, "bomLineId");
  if (bomLineId) await requireConfigurationBomLine(configurationId, bomLineId);
  const data = {
    configurationId,
    sectionId,
    type: String(formData.get("type") ?? "DI") as IoType,
    tag: String(formData.get("tag") ?? "").trim(),
    direction: String(formData.get("direction") ?? "INPUT") as IoDirection,
    dataType: text(formData, "dataType"),
    description: text(formData, "description"),
    notes: text(formData, "notes"),
    bomLineId,
    channelRef: text(formData, "channelRef"),
  };
  if (!data.tag) throw new Error("IO tag is required");
  const saved = id
    ? await prisma.ioPoint.update({ where: { id }, data })
    : await prisma.ioPoint.create({ data });
  revalidatePath(`/projects/${projectId}`);

  const [categories, siblings, device] = await Promise.all([
    prisma.componentCategory.findMany({ select: { id: true, name: true, parentId: true } }),
    prisma.ioPoint.findMany({
      where: { configurationId },
      select: { id: true, tag: true, bomLineId: true, channelRef: true },
    }),
    bomLineId
      ? prisma.bomLine.findUnique({
          where: { id: bomLineId },
          include: { component: true },
        })
      : Promise.resolve(null),
  ]);
  const warnings = ioMappingWarnings({
    type: data.type,
    direction: data.direction,
    bomLineId,
    channelRef: data.channelRef,
    deviceCategoryNames: deviceCategoryNames(device?.component?.categoryId, categories),
    occupied: siblings,
    pointId: saved.id,
  });
  if (warnings.length) {
    redirect(
      `/projects/${projectId}/io?config=${configurationId}&warn=${encodeURIComponent(warnings.join(" · "))}`,
    );
  }
}

export async function deleteIoPointAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  await requireProjectIoPoint(projectId, id);
  await prisma.ioPoint.delete({ where: { id } });
  revalidatePath(`/projects/${projectId}`);
}
