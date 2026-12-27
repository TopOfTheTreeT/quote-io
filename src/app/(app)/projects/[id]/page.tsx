import { ProjectTabs } from "@/components/ProjectTabs";
import { updateProjectAction } from "@/app/actions/projects";
import { loadProject, requirePageUser } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { PROJECT_STATUSES } from "@/lib/constants";

export default async function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const project = await loadProject(id);
  const bomCount = await prisma.bomLine.count({
    where: { configuration: { projectId: id } },
  });
  const ioCounts = await prisma.ioPoint.groupBy({
    by: ["type"],
    where: { configuration: { projectId: id } },
    _count: true,
  });
  const editable = canEditProjects(user.role);

  return (
    <div>
      <h1 className="page-title">{project.name}</h1>
      <p className="muted">
        {project.customer ?? "No customer"} · {project.status} · Rev {project.revisionLabel ?? "—"}
      </p>
      <ProjectTabs projectId={id} active="Overview" />
      <div className="row" style={{ alignItems: "stretch" }}>
        <form action={updateProjectAction} className="panel stack" style={{ flex: 1, minWidth: 280 }}>
          <input type="hidden" name="id" value={project.id} />
          <label>
            Name
            <input name="name" defaultValue={project.name} disabled={!editable} />
          </label>
          <label>
            Customer
            <input name="customer" defaultValue={project.customer ?? ""} disabled={!editable} />
          </label>
          <label>
            Site
            <input name="site" defaultValue={project.site ?? ""} disabled={!editable} />
          </label>
          <label>
            Description
            <textarea name="description" rows={3} defaultValue={project.description ?? ""} disabled={!editable} />
          </label>
          <label>
            Revision
            <input name="revisionLabel" defaultValue={project.revisionLabel ?? ""} disabled={!editable} />
          </label>
          <label>
            Tags
            <input name="tags" defaultValue={project.tags ?? ""} disabled={!editable} />
          </label>
          <label>
            Notes
            <textarea name="notes" rows={3} defaultValue={project.notes ?? ""} disabled={!editable} />
          </label>
          <label>
            Status
            <select name="status" defaultValue={project.status} disabled={!editable}>
              {PROJECT_STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          {editable ? <button type="submit">Save metadata</button> : null}
        </form>
        <div className="panel stack" style={{ minWidth: 240 }}>
          <h2>Quick stats</h2>
          <div>Configurations: {project.configurations.length}</div>
          <div>Sections: {project.sections.length}</div>
          <div>BOM lines (all configs): {bomCount}</div>
          <div>
            IO by type:{" "}
            {ioCounts.length
              ? ioCounts.map((row) => `${row.type} ${row._count}`).join(", ")
              : "none"}
          </div>
        </div>
      </div>
    </div>
  );
}
