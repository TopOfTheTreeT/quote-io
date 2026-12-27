import { ProjectTabs } from "@/components/ProjectTabs";
import { DeleteButton } from "@/components/DeleteButton";
import { FormModal } from "@/components/FormModal";
import { IconSubmitButton } from "@/components/IconSubmitButton";
import {
  createSectionAction,
  deleteSectionAction,
  renameSectionAction,
  reorderSectionAction,
} from "@/app/actions/projects";
import { loadProject, requirePageUser } from "@/lib/access";
import { canEditProjects } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { buildSectionTree, sectionPath } from "@/lib/section-path";

export default async function SectionsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const project = await loadProject(id);
  const editable = canEditProjects(user.role);
  const tree = buildSectionTree(project.sections);
  const counts = await prisma.bomLine.groupBy({
    by: ["sectionId"],
    where: { configuration: { projectId: id } },
    _count: true,
  });
  const ioCounts = await prisma.ioPoint.groupBy({
    by: ["sectionId"],
    where: { configuration: { projectId: id } },
    _count: true,
  });
  const bomBySection = Object.fromEntries(counts.map((row) => [row.sectionId, row._count]));
  const ioBySection = Object.fromEntries(ioCounts.map((row) => [row.sectionId, row._count]));

  const render = (
    nodes: Array<(typeof project.sections)[number] & { children: unknown[] }>,
    depth: number,
  ) =>
    nodes.map((section) => {
      const attached = (bomBySection[section.id] ?? 0) + (ioBySection[section.id] ?? 0);
      const needsStrategy = Boolean(attached || section.children.length);
      return (
        <div key={section.id} className="panel stack" style={{ marginLeft: depth * 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>{sectionPath(section.id, project.sections)}</strong>
            <span className="muted">
              BOM {bomBySection[section.id] ?? 0} · IO {ioBySection[section.id] ?? 0}
            </span>
          </div>
          {editable ? (
            <div className="row-actions" style={{ justifyContent: "flex-start" }}>
              <form action={reorderSectionAction}>
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="direction" value="up" />
                <IconSubmitButton label={`Move ${section.name} up`} icon="up" />
              </form>
              <form action={reorderSectionAction}>
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="direction" value="down" />
                <IconSubmitButton label={`Move ${section.name} down`} icon="down" />
              </form>
              <FormModal
                title={`Rename ${section.name}`}
                action={renameSectionAction}
                submitLabel="Save section"
                triggerIcon="edit"
                triggerAriaLabel={`Edit ${section.name}`}
              >
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                <label>
                  Name
                  <input name="name" defaultValue={section.name} required />
                </label>
              </FormModal>
              <FormModal
                title={`Add child under ${section.name}`}
                action={createSectionAction}
                submitLabel="Add child"
                triggerLabel="Add child"
                triggerClassName="secondary"
              >
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="parentId" value={section.id} />
                <label>
                  Nested section
                  <input name="name" required />
                </label>
              </FormModal>
              <DeleteButton
                action={deleteSectionAction}
                title={`Delete ${section.name}`}
                message={
                  needsStrategy
                    ? `Delete section ${section.name}? Choose how to handle attached BOM, IO, and child sections.`
                    : `Delete section ${section.name}? This cannot be undone.`
                }
                ariaLabel={`Delete ${section.name}`}
              >
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                {needsStrategy ? (
                  <label>
                    Delete strategy
                    <select name="strategy" defaultValue={section.parentId ? "move" : "delete"}>
                      {section.parentId ? <option value="move">Move items to parent, then delete</option> : null}
                      <option value="delete">Delete section and attached BOM/IO</option>
                    </select>
                  </label>
                ) : (
                  <input type="hidden" name="strategy" value="delete" />
                )}
              </DeleteButton>
            </div>
          ) : null}
          {section.children.length
            ? render(
                section.children as Array<(typeof project.sections)[number] & { children: unknown[] }>,
                depth + 1,
              )
            : null}
        </div>
      );
    });

  return (
    <div className="stack">
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="Sections" />
      {editable ? (
        <div className="panel">
          <div className="panel-head">
            <h2>Sections</h2>
            <FormModal
              title="Add section"
              action={createSectionAction}
              submitLabel="Add section"
              triggerLabel="Add section"
            >
              <input type="hidden" name="projectId" value={id} />
              <label>
                Top-level section
                <input name="name" placeholder="Conveyance" required />
              </label>
            </FormModal>
          </div>
        </div>
      ) : null}
      {render(tree, 0)}
    </div>
  );
}
