import Link from "next/link";
import { FormModal } from "@/components/FormModal";
import { createProjectAction, duplicateProjectAction } from "@/app/actions/projects";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/access";
import { canEditProjects } from "@/lib/rbac";

export default async function ProjectsPage() {
  const user = await requirePageUser();
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      configurations: { include: { _count: { select: { bomLines: true, ioPoints: true } } } },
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
          <FormModal
            title="New project"
            action={createProjectAction}
            submitLabel="Create project"
            triggerLabel="New project"
          >
            <label>
              Project name
              <input name="name" required placeholder="Cell 12 — Pick from Infeed, Place to Rack" />
            </label>
            <label>
              Customer
              <input name="customer" />
            </label>
            <label>
              Site
              <input name="site" />
            </label>
            <label>
              Description
              <textarea name="description" rows={3} />
            </label>
            <label>
              Target date
              <input type="date" name="targetDate" />
            </label>
            <label>
              Revision label
              <input name="revisionLabel" placeholder="A" />
            </label>
            <label>
              Tags
              <input name="tags" placeholder="robot-cell, pick-place" />
            </label>
          </FormModal>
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
              <th>BOM / IO</th>
              <th>Revision</th>
              <th></th>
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
                <td>
                  {project.configurations.reduce((sum, configuration) => sum + configuration._count.bomLines, 0)} /{" "}
                  {project.configurations.reduce((sum, configuration) => sum + configuration._count.ioPoints, 0)}
                </td>
                <td>{project.revisionLabel ?? "—"}</td>
                <td>
                  {canEditProjects(user.role) ? (
                    <form action={duplicateProjectAction}>
                      <input type="hidden" name="id" value={project.id} />
                      <button className="secondary" type="submit">
                        Duplicate
                      </button>
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
            {projects.length === 0 ? (
              <tr>
                <td colSpan={8} className="muted">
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
