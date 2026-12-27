import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { canAdminLibrary, canEditProjects } from "@/lib/rbac";
import { prisma } from "@/lib/db";

export async function requirePageUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireEditor() {
  const user = await requirePageUser();
  if (!canEditProjects(user.role)) {
    redirect("/projects");
  }
  return user;
}

export async function requireAdmin() {
  const user = await requirePageUser();
  if (!canAdminLibrary(user.role)) {
    redirect("/projects");
  }
  return user;
}

export async function loadProject(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      sections: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      configurations: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!project) redirect("/projects");
  return project;
}

export function selectedConfigurationId(
  configurations: { id: string; isBaseline: boolean }[],
  requested?: string,
) {
  if (requested && configurations.some((configuration) => configuration.id === requested)) {
    return requested;
  }
  return configurations.find((configuration) => configuration.isBaseline)?.id ?? configurations[0]?.id;
}
