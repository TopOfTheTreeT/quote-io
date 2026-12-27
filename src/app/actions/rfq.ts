"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireEditor } from "@/lib/access";
import type { RfqIoMode } from "@/generated/prisma/client";

export async function createRfqAction(formData: FormData) {
  const user = await requireEditor();
  const projectId = String(formData.get("projectId") ?? "");
  const configurationId = String(formData.get("configurationId") ?? "");
  const vendorId = String(formData.get("vendorId") ?? "");
  const ioMode = String(formData.get("ioMode") ?? "NONE") as RfqIoMode;
  const excludedCategories = new Set(formData.getAll("excludeCategory").map(String));
  const includedIds = new Set(formData.getAll("includeLine").map(String));

  const lines = await prisma.bomLine.findMany({
    where: { configurationId },
    include: { component: true },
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
      lines: {
        create: lines.map((line) => {
          const categoryId = line.component?.categoryId;
          const excludedByCategory = categoryId ? excludedCategories.has(categoryId) : false;
          const included = includedIds.size ? includedIds.has(line.id) && !excludedByCategory : !excludedByCategory;
          return { bomLineId: line.id, included };
        }),
      },
    },
  });
  revalidatePath(`/projects/${projectId}/rfq`);
  redirect(`/projects/${projectId}/rfq/${rfq.id}`);
}
