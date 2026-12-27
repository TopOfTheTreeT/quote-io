"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/access";
import type { ApprovalStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { parseCatalogCsv } from "@/lib/catalog-import";

function text(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value.length ? value : null;
}

function numberOrNull(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function saveVendorAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  const data = {
    name: String(formData.get("name") ?? "").trim(),
    contact: text(formData, "contact"),
    email: text(formData, "email"),
    phone: text(formData, "phone"),
    notes: text(formData, "notes"),
  };
  if (!data.name) throw new Error("Vendor name is required");
  if (id) await prisma.vendor.update({ where: { id }, data });
  else await prisma.vendor.create({ data });
  revalidatePath("/admin");
  revalidatePath("/library");
}

export async function deleteVendorAction(formData: FormData) {
  await requireAdmin();
  await prisma.vendor.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin");
}

export async function saveCategoryAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  const data = {
    name: String(formData.get("name") ?? "").trim(),
    parentId: text(formData, "parentId"),
  };
  if (!data.name) throw new Error("Category name is required");
  if (id && data.parentId === id) throw new Error("A category cannot be its own parent");
  if (id) await prisma.componentCategory.update({ where: { id }, data });
  else await prisma.componentCategory.create({ data });
  revalidatePath("/admin");
  revalidatePath("/library");
}

export async function deleteCategoryAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const [childCount, componentCount] = await Promise.all([
    prisma.componentCategory.count({ where: { parentId: id } }),
    prisma.component.count({ where: { categoryId: id } }),
  ]);
  if (childCount || componentCount) {
    throw new Error("Move or delete child categories and components before deleting this category");
  }
  await prisma.componentCategory.delete({ where: { id } });
  revalidatePath("/admin");
  revalidatePath("/library");
}

export async function saveComponentAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  const data = {
    manufacturer: String(formData.get("manufacturer") ?? "").trim(),
    mpn: String(formData.get("mpn") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    categoryId: String(formData.get("categoryId") ?? ""),
    uom: String(formData.get("uom") ?? "ea").trim() || "ea",
    listPrice: numberOrNull(formData, "listPrice"),
    leadTimeDays: numberOrNull(formData, "leadTimeDays"),
    datasheetUrl: text(formData, "datasheetUrl"),
    imageUrl: text(formData, "imageUrl"),
    internalPartNumber: text(formData, "internalPartNumber"),
    approvalStatus: String(formData.get("approvalStatus") ?? "DRAFT") as ApprovalStatus,
    notes: text(formData, "notes"),
  };
  if (!data.manufacturer || !data.mpn || !data.description || !data.categoryId) {
    throw new Error("Manufacturer, MPN, description, and category are required");
  }
  const saved = id
    ? await prisma.component.update({ where: { id }, data })
    : await prisma.component.create({ data });
  const user = await requireAdmin();
  await writeAuditLog({
    actorId: user.id,
    action: id ? "COMPONENT_UPDATE" : "COMPONENT_CREATE",
    entityType: "Component",
    entityId: saved.id,
    detail: `${saved.manufacturer} ${saved.mpn}`,
  });
  revalidatePath("/admin");
  revalidatePath("/library");
}

export async function importCatalogCsvAction(formData: FormData) {
  const user = await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("CSV file is required");
  const parsed = parseCatalogCsv(await file.text());
  const categories = await prisma.componentCategory.findMany();
  const byName = new Map(categories.map((category) => [category.name.toLowerCase(), category.id]));
  const report: string[] = [...parsed.errors];
  let created = 0;
  let updated = 0;
  for (const row of parsed.rows) {
    const categoryId = byName.get(row.category.toLowerCase());
    if (!categoryId) {
      report.push(`${row.manufacturer} ${row.mpn}: unknown category ${row.category}`);
      continue;
    }
    const existing = await prisma.component.findUnique({
      where: { manufacturer_mpn: { manufacturer: row.manufacturer, mpn: row.mpn } },
    });
    const data = {
      manufacturer: row.manufacturer,
      mpn: row.mpn,
      description: row.description,
      categoryId,
      uom: row.uom,
      listPrice: row.listPrice,
      leadTimeDays: row.leadTimeDays,
      datasheetUrl: row.datasheetUrl,
      imageUrl: row.imageUrl,
      internalPartNumber: row.internalPartNumber,
      approvalStatus: row.approvalStatus,
      notes: row.notes,
    };
    if (existing) {
      await prisma.component.update({ where: { id: existing.id }, data });
      updated += 1;
    } else {
      await prisma.component.create({ data });
      created += 1;
    }
  }
  await writeAuditLog({
    actorId: user.id,
    action: "CATALOG_IMPORT",
    entityType: "Component",
    detail: `created ${created}, updated ${updated}, issues ${report.length}`,
  });
  revalidatePath("/admin");
  revalidatePath("/library");
  if (report.length) {
    throw new Error(`Import finished with issues. Created ${created}, updated ${updated}. ${report.join(" | ")}`);
  }
}

export async function deleteComponentAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const used = await prisma.bomLine.count({ where: { componentId: id } });
  if (used) throw new Error("Component is used on a BOM; deprecate it instead");
  await prisma.component.delete({ where: { id } });
  revalidatePath("/admin");
  revalidatePath("/library");
}
