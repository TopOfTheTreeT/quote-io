import { ProjectTabs } from "@/components/ProjectTabs";
import { FormModal } from "@/components/FormModal";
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
        <div className="panel stack" style={{ flex: 1, minWidth: 280 }}>
          <div className="panel-head">
            <h2>Project metadata</h2>
            {editable ? (
              <FormModal
                title="Edit project metadata"
                action={updateProjectAction}
                submitLabel="Save metadata"
                triggerIcon="edit"
                triggerAriaLabel="Edit project metadata"
              >
                <input type="hidden" name="id" value={project.id} />
                <label>
                  Name
                  <input name="name" defaultValue={project.name} required />
                </label>
                <label>
                  Customer
                  <input name="customer" defaultValue={project.customer ?? ""} />
                </label>
                <label>
                  Site
                  <input name="site" defaultValue={project.site ?? ""} />
                </label>
                <label>
                  Description
                  <textarea name="description" rows={3} defaultValue={project.description ?? ""} />
                </label>
                <label>
                  Target date
                  <input
                    type="date"
                    name="targetDate"
                    defaultValue={project.targetDate ? project.targetDate.toISOString().slice(0, 10) : ""}
                  />
                </label>
                <label>
                  Revision
                  <input name="revisionLabel" defaultValue={project.revisionLabel ?? ""} />
                </label>
                <label>
                  Tags
                  <input name="tags" defaultValue={project.tags ?? ""} />
                </label>
                <label>
                  Notes
                  <textarea name="notes" rows={3} defaultValue={project.notes ?? ""} />
                </label>
                <label>
                  Status
                  <select name="status" defaultValue={project.status}>
                    {PROJECT_STATUSES.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
              </FormModal>
            ) : null}
          </div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{project.name}</dd>
            <dt>Customer</dt>
            <dd>{project.customer ?? "—"}</dd>
            <dt>Site</dt>
            <dd>{project.site ?? "—"}</dd>
            <dt>Description</dt>
            <dd>{project.description ?? "—"}</dd>
            <dt>Target date</dt>
            <dd>{project.targetDate ? project.targetDate.toISOString().slice(0, 10) : "—"}</dd>
            <dt>Revision</dt>
            <dd>{project.revisionLabel ?? "—"}</dd>
            <dt>Tags</dt>
            <dd>{project.tags ?? "—"}</dd>
            <dt>Notes</dt>
            <dd>{project.notes ?? "—"}</dd>
            <dt>Status</dt>
            <dd>{project.status}</dd>
          </dl>
        </div>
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
