"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/access";
import type { ApprovalStatus } from "@/generated/prisma/client";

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
  if (id) await prisma.component.update({ where: { id }, data });
  else await prisma.component.create({ data });
  revalidatePath("/admin");
  revalidatePath("/library");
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
