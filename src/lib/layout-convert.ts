import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { convertStepToGlb } from "@/lib/step-to-glb";
import { layoutRevisionDir } from "@/lib/layout-storage";

export async function processLayoutRevision(layoutId: string) {
  const layout = await prisma.layoutRevision.findUnique({ where: { id: layoutId } });
  if (!layout) return;

  await prisma.layoutRevision.update({
    where: { id: layoutId },
    data: { status: "PROCESSING", error: null },
  });

  try {
    const stepBytes = await readFile(layout.originalPath);
    const converted = await convertStepToGlb(new Uint8Array(stepBytes));
    const glbPath = path.join(layoutRevisionDir(layout.projectId, layout.revision), "layout.glb");
    await writeFile(glbPath, converted.glb);
    await prisma.layoutRevision.update({
      where: { id: layoutId },
      data: {
        status: "READY",
        glbPath,
        units: converted.units,
        error: null,
      },
    });
  } catch (error) {
    await prisma.layoutRevision.update({
      where: { id: layoutId },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : "STEP conversion failed",
      },
    });
  }
}
