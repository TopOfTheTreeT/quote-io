"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin, requireEditor } from "@/lib/access";
import { descendantIds } from "@/lib/section-path";
import { duplicateConfiguration, duplicateProject } from "@/lib/duplicate";
import { writeAuditLog } from "@/lib/audit";
import type { ProjectStatus } from "@/generated/prisma/client";

function text(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value.length ? value : null;
}

export async function createProjectAction(formData: FormData) {
  const user = await requireEditor();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Project name is required");
  const project = await prisma.project.create({
    data: {
      name,
      customer: text(formData, "customer"),
      site: text(formData, "site"),
      description: text(formData, "description"),
      targetDate: text(formData, "targetDate") ? new Date(String(formData.get("targetDate"))) : null,
      revisionLabel: text(formData, "revisionLabel"),
      tags: text(formData, "tags"),
      notes: text(formData, "notes"),
      createdById: user.id,
      members: { create: { userId: user.id, role: "OWNER" } },
      configurations: { create: { name: "Config A", isBaseline: true } },
    },
  });
  redirect(`/projects/${project.id}`);
}

export async function updateProjectAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "DRAFT") as ProjectStatus;
  await prisma.project.update({
    where: { id },
    data: {
      name: String(formData.get("name") ?? "").trim(),
      customer: text(formData, "customer"),
      site: text(formData, "site"),
      description: text(formData, "description"),
      targetDate: text(formData, "targetDate") ? new Date(String(formData.get("targetDate"))) : null,
      revisionLabel: text(formData, "revisionLabel"),
      tags: text(formData, "tags"),
      notes: text(formData, "notes"),
      status,
    },
  });
  revalidatePath(`/projects/${id}`);
}

export async function createSectionAction(formData: FormData) {
  await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const parentId = text(formData, "parentId");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Section name is required");
  const siblings = await prisma.section.count({
    where: { projectId, parentId },
  });
  await prisma.section.create({
    data: { projectId, parentId, name, sortOrder: siblings },
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function renameSectionAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Section name is required");
  await prisma.section.update({ where: { id }, data: { name } });
  revalidatePath(`/projects/${projectId}`);
}

export async function reorderSectionAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const direction = String(formData.get("direction") ?? "");
  const section = await prisma.section.findUnique({ where: { id } });
  if (!section) return;
  const siblings = await prisma.section.findMany({
    where: { projectId, parentId: section.parentId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  const index = siblings.findIndex((item) => item.id === id);
  const swapWith = direction === "up" ? siblings[index - 1] : siblings[index + 1];
  if (!swapWith) return;
  await prisma.$transaction([
    prisma.section.update({ where: { id: section.id }, data: { sortOrder: swapWith.sortOrder } }),
    prisma.section.update({ where: { id: swapWith.id }, data: { sortOrder: section.sortOrder } }),
  ]);
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteSectionAction(formData: FormData) {
  await requireEditor();
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const strategy = String(formData.get("strategy") ?? "");
  const section = await prisma.section.findUnique({ where: { id } });
  if (!section) return;
  const all = await prisma.section.findMany({ where: { projectId } });
  const ids = [id, ...descendantIds(id, all)];
  const bomCount = await prisma.bomLine.count({ where: { sectionId: { in: ids } } });
  const ioCount = await prisma.ioPoint.count({ where: { sectionId: { in: ids } } });
  const childCount = ids.length - 1;
  if ((bomCount || ioCount || childCount) && strategy !== "move" && strategy !== "delete") {
    throw new Error("Section has attached items; choose move or delete");
  }
  if (strategy === "move") {
    const targetId = section.parentId;
    if (!targetId) {
      throw new Error("Top-level sections with items cannot be moved; delete items or nest first");
    }
    await prisma.$transaction([
      prisma.bomLine.updateMany({ where: { sectionId: { in: ids } }, data: { sectionId: targetId } }),
      prisma.ioPoint.updateMany({ where: { sectionId: { in: ids } }, data: { sectionId: targetId } }),
      prisma.section.updateMany({ where: { parentId: id }, data: { parentId: targetId } }),
    ]);
  } else if (strategy === "delete") {
    await prisma.ioPoint.deleteMany({ where: { sectionId: { in: ids } } });
    await prisma.bomLine.deleteMany({ where: { sectionId: { in: ids } } });
    for (const sectionId of [...ids].reverse()) {
      await prisma.section.delete({ where: { id: sectionId } });
    }
    revalidatePath(`/projects/${projectId}`);
    return;
  }
  await prisma.section.delete({ where: { id } });
  revalidatePath(`/projects/${projectId}`);
}

export async function createConfigurationAction(formData: FormData) {
  await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Configuration name is required");
  await prisma.configuration.create({ data: { projectId, name } });
  revalidatePath(`/projects/${projectId}`);
}

export async function setBaselineConfigurationAction(formData: FormData) {
  await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const id = String(formData.get("id") ?? "");
  await prisma.$transaction([
    prisma.configuration.updateMany({ where: { projectId }, data: { isBaseline: false } }),
    prisma.configuration.update({ where: { id }, data: { isBaseline: true } }),
  ]);
  revalidatePath(`/projects/${projectId}`);
}

export async function renameConfigurationAction(formData: FormData) {
  await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Configuration name is required");
  await prisma.configuration.update({ where: { id }, data: { name } });
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteConfigurationAction(formData: FormData) {
  await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const id = String(formData.get("id") ?? "");
  const configuration = await prisma.configuration.findFirst({ where: { id, projectId } });
  if (!configuration) throw new Error("Configuration not found");
  const count = await prisma.configuration.count({ where: { projectId } });
  if (count < 2) throw new Error("A project must keep at least one configuration");
  const rfqCount = await prisma.rfq.count({ where: { configurationId: id } });
  if (rfqCount > 0) {
    throw new Error("Cannot delete a configuration that has issued RFQs");
  }
  await prisma.configuration.delete({ where: { id } });
  if (configuration.isBaseline) {
    const next = await prisma.configuration.findFirst({
      where: { projectId },
      orderBy: { createdAt: "asc" },
    });
    if (next) await prisma.configuration.update({ where: { id: next.id }, data: { isBaseline: true } });
  }
  revalidatePath(`/projects/${projectId}`);
}

export async function duplicateConfigurationAction(formData: FormData) {
  const user = await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const id = String(formData.get("id") ?? "");
  const copy = await duplicateConfiguration(id);
  await writeAuditLog({
    actorId: user.id,
    action: "CONFIG_DUPLICATE",
    entityType: "Configuration",
    entityId: copy.id,
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function duplicateProjectAction(formData: FormData) {
  const user = await requireEditor();
  const id = String(formData.get("id") ?? "");
  const copy = await duplicateProject(id, user.id);
  await writeAuditLog({
    actorId: user.id,
    action: "PROJECT_DUPLICATE",
    entityType: "Project",
    entityId: copy.id,
  });
  redirect(`/projects/${copy.id}`);
}

export async function retryLayoutConversionAction(formData: FormData) {
  await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const layoutId = String(formData.get("layoutId") ?? "");
  const { processLayoutRevision } = await import("@/lib/layout-convert");
  await processLayoutRevision(layoutId);
  revalidatePath(`/projects/${projectId}/layout`);
}

export async function updateUserRoleAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "ENGINEER") as "ADMIN" | "ENGINEER" | "VIEWER";
  await prisma.user.update({ where: { id }, data: { role } });
  revalidatePath("/admin/users");
}
