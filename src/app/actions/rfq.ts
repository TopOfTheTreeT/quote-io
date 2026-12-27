"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireEditor } from "@/lib/access";
import { writeAuditLog } from "@/lib/audit";
import { rfqLineEligible } from "@/lib/rfq-eligibility";
import { expandExcludedCategoryIds } from "@/lib/rfq-categories";
import { rfqIoSnapshot } from "@/lib/rfq-io-snapshot";
import { rfqLineSnapshot } from "@/lib/rfq-snapshot";
import type { RfqIoMode } from "@/generated/prisma/client";

export async function createRfqAction(formData: FormData) {
  const user = await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const configurationId = String(formData.get("configurationId") ?? "");
  const vendorId = String(formData.get("vendorId") ?? "");
  const ioMode = String(formData.get("ioMode") ?? "NONE") as RfqIoMode;
  const knownLineIds = new Set(formData.getAll("knownLine").map(String));
  const includedIds = new Set(formData.getAll("includeLine").map(String));
  const categories = await prisma.componentCategory.findMany({
    select: { id: true, parentId: true },
  });
  const excludedCategories = expandExcludedCategoryIds(
    formData.getAll("excludeCategory").map(String),
    categories,
  );

  const configuration = await prisma.configuration.findFirst({
    where: { id: configurationId, projectId },
    include: { project: { include: { sections: true } } },
  });
  if (!configuration) throw new Error("Configuration does not belong to this project");
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) throw new Error("Vendor not found");

  const lines = await prisma.bomLine.findMany({
    where: { configurationId },
    include: { component: true },
  });

  const snapshots = lines.map((line) => {
    const categoryId = line.component?.categoryId;
    const excludedByCategory = categoryId ? excludedCategories.has(categoryId) : false;
    const selected = knownLineIds.has(line.id) ? includedIds.has(line.id) : true;
    const included = selected && !excludedByCategory;
    return rfqLineSnapshot(line, configuration.project.sections, included);
  });

  const eligibleCount = snapshots.filter((line) => rfqLineEligible(line, user.role)).length;
  if (eligibleCount === 0) {
    throw new Error("This RFQ package has no included lines. Select at least one eligible BOM line.");
  }

  const ioPoints =
    ioMode === "NONE"
      ? []
      : await prisma.ioPoint.findMany({
          where: { configurationId },
          include: { bomLine: { include: { component: true } } },
        });

  const rfq = await prisma.rfq.create({
    data: {
      projectId,
      configurationId,
      vendorId,
      requestedById: user.id,
      quoteByDate: formData.get("quoteByDate")
        ? new Date(String(formData.get("quoteByDate")))
        : null,
      scopeNotes: String(formData.get("scopeNotes") ?? "") || null,
      incoterms: String(formData.get("incoterms") ?? "") || null,
      ioMode,
      ioSnapshotted: ioMode !== "NONE",
      lines: { create: snapshots },
      ioPoints: {
        create: ioPoints.map((point) => rfqIoSnapshot(point, configuration.project.sections)),
      },
    },
  });

  await writeAuditLog({
    actorId: user.id,
    action: "RFQ_CREATE",
    entityType: "Rfq",
    entityId: rfq.id,
    detail: `${vendor.name} · ${configuration.name} · ${eligibleCount} included`,
  });

  revalidatePath(`/projects/${projectId}/rfq`);
  redirect(`/projects/${projectId}/rfq/${rfq.id}`);
}
