import { prisma } from "@/lib/db";
import { copyLayoutFile, ensureLayoutDir } from "@/lib/layout-storage";
import path from "node:path";

export async function duplicateConfiguration(configurationId: string, name?: string) {
  const source = await prisma.configuration.findUnique({
    where: { id: configurationId },
    include: { bomLines: true, ioPoints: true },
  });
  if (!source) throw new Error("Configuration not found");
  const copy = await prisma.configuration.create({
    data: {
      projectId: source.projectId,
      name: name?.trim() || `${source.name} copy`,
      notes: source.notes,
      isBaseline: false,
    },
  });
  const lineMap = new Map<string, string>();
  for (const line of source.bomLines) {
    const created = await prisma.bomLine.create({
      data: {
        configurationId: copy.id,
        sectionId: line.sectionId,
        componentId: line.componentId,
        isCustom: line.isCustom,
        customManufacturer: line.customManufacturer,
        customMpn: line.customMpn,
        customDescription: line.customDescription,
        quantity: line.quantity,
        uom: line.uom,
        tag: line.tag,
        locationNote: line.locationNote,
        spareQty: line.spareQty,
        mountPanelRef: line.mountPanelRef,
        notes: line.notes,
        sortOrder: line.sortOrder,
      },
    });
    lineMap.set(line.id, created.id);
  }
  for (const point of source.ioPoints) {
    await prisma.ioPoint.create({
      data: {
        configurationId: copy.id,
        sectionId: point.sectionId,
        type: point.type,
        tag: point.tag,
        direction: point.direction,
        dataType: point.dataType,
        description: point.description,
        debounceMs: point.debounceMs,
        notes: point.notes,
        bomLineId: point.bomLineId ? (lineMap.get(point.bomLineId) ?? null) : null,
        channelRef: point.channelRef,
        sortOrder: point.sortOrder,
      },
    });
  }
  return copy;
}

export async function duplicateProject(projectId: string, createdById: string) {
  const source = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      sections: true,
      configurations: true,
      layouts: { where: { isActive: true }, include: { markers: true } },
    },
  });
  if (!source) throw new Error("Project not found");

  const copy = await prisma.project.create({
    data: {
      name: `${source.name} copy`,
      customer: source.customer,
      site: source.site,
      description: source.description,
      targetDate: source.targetDate,
      revisionLabel: source.revisionLabel,
      tags: source.tags,
      notes: source.notes,
      status: "DRAFT",
      createdById,
      members: { create: { userId: createdById, role: "OWNER" } },
    },
  });

  const sectionMap = new Map<string, string>();
  const remaining = [...source.sections];
  while (remaining.length) {
    const next = remaining.find((section) => !section.parentId || sectionMap.has(section.parentId));
    if (!next) throw new Error("Section tree could not be copied");
    remaining.splice(remaining.indexOf(next), 1);
    const created = await prisma.section.create({
      data: {
        projectId: copy.id,
        parentId: next.parentId ? sectionMap.get(next.parentId) : null,
        name: next.name,
        sortOrder: next.sortOrder,
      },
    });
    sectionMap.set(next.id, created.id);
  }

  for (const configuration of source.configurations) {
    const cloned = await duplicateConfiguration(configuration.id, configuration.name);
    await prisma.configuration.update({
      where: { id: cloned.id },
      data: { projectId: copy.id, isBaseline: configuration.isBaseline },
    });
    const lines = await prisma.bomLine.findMany({ where: { configurationId: cloned.id } });
    for (const line of lines) {
      await prisma.bomLine.update({
        where: { id: line.id },
        data: { sectionId: sectionMap.get(line.sectionId) ?? line.sectionId },
      });
    }
    const points = await prisma.ioPoint.findMany({ where: { configurationId: cloned.id } });
    for (const point of points) {
      await prisma.ioPoint.update({
        where: { id: point.id },
        data: { sectionId: sectionMap.get(point.sectionId) ?? point.sectionId },
      });
    }
  }

  const layout = source.layouts[0];
  if (layout?.glbPath) {
    const dir = await ensureLayoutDir(copy.id, 1);
    const originalPath = path.join(dir, path.basename(layout.originalPath));
    const glbPath = path.join(dir, "layout.glb");
    await copyLayoutFile(layout.originalPath, originalPath);
    await copyLayoutFile(layout.glbPath, glbPath);
    const revision = await prisma.layoutRevision.create({
      data: {
        projectId: copy.id,
        revision: 1,
        filename: layout.filename,
        originalPath,
        glbPath,
        status: layout.status,
        units: layout.units,
        notes: layout.notes,
        uploadedById: createdById,
        isActive: true,
      },
    });
    if (layout.markers.length) {
      await prisma.sectionMarker.createMany({
        data: layout.markers
          .filter((marker) => sectionMap.has(marker.sectionId))
          .map((marker) => ({
            layoutRevisionId: revision.id,
            sectionId: sectionMap.get(marker.sectionId)!,
            x: marker.x,
            y: marker.y,
            z: marker.z,
            normalX: marker.normalX,
            normalY: marker.normalY,
            normalZ: marker.normalZ,
            placedById: createdById,
          })),
      });
    }
  }

  return copy;
}
