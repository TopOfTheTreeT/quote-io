import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/access";
import { canEditProjects } from "@/lib/rbac";

export default async function ProjectsPage() {
  const user = await requirePageUser();
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      configurations: true,
      _count: { select: { sections: true } },
    },
  });

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="muted">Cell designs, configurations, BOM, and IO maps.</p>
        </div>
        {canEditProjects(user.role) ? (
          <Link className="button" href="/projects/new">
            New project
          </Link>
        ) : null}
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Project</th>
              <th>Customer / site</th>
              <th>Status</th>
              <th>Sections</th>
              <th>Configurations</th>
              <th>Revision</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id}>
                <td>
                  <Link href={`/projects/${project.id}`}>{project.name}</Link>
                </td>
                <td>
                  {[project.customer, project.site].filter(Boolean).join(" · ") || "—"}
                </td>
                <td>{project.status}</td>
                <td>{project._count.sections}</td>
                <td>{project.configurations.length}</td>
                <td>{project.revisionLabel ?? "—"}</td>
              </tr>
            ))}
            {projects.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">
                  No projects yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
