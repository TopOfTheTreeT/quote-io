import { prisma } from "@/lib/db";

export async function requireProjectConfiguration(projectId: string, configurationId: string) {
  const configuration = await prisma.configuration.findFirst({
    where: { id: configurationId, projectId },
  });
  if (!configuration) throw new Error("Configuration does not belong to this project");
  return configuration;
}

export async function requireProjectSection(projectId: string, sectionId: string) {
  const section = await prisma.section.findFirst({
    where: { id: sectionId, projectId },
  });
  if (!section) throw new Error("Section does not belong to this project");
  return section;
}

export async function requireConfigurationBomLine(configurationId: string, bomLineId: string) {
  const line = await prisma.bomLine.findFirst({
    where: { id: bomLineId, configurationId },
  });
  if (!line) throw new Error("BOM line does not belong to this configuration");
  return line;
}

export async function requireProjectBomLine(projectId: string, bomLineId: string) {
  const line = await prisma.bomLine.findFirst({
    where: { id: bomLineId, configuration: { projectId } },
  });
  if (!line) throw new Error("BOM line does not belong to this project");
  return line;
}

export async function requireProjectIoPoint(projectId: string, ioPointId: string) {
  const point = await prisma.ioPoint.findFirst({
    where: { id: ioPointId, configuration: { projectId } },
  });
  if (!point) throw new Error("IO point does not belong to this project");
  return point;
}
