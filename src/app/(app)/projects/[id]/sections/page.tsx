import { ProjectTabs } from "@/components/ProjectTabs";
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
      return (
        <div key={section.id} className="panel stack" style={{ marginLeft: depth * 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>{sectionPath(section.id, project.sections)}</strong>
            <span className="muted">
              BOM {bomBySection[section.id] ?? 0} · IO {ioBySection[section.id] ?? 0}
            </span>
          </div>
          {editable ? (
            <div className="row">
              <form action={renameSectionAction} className="row">
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                <input name="name" defaultValue={section.name} />
                <button className="secondary" type="submit">
                  Rename
                </button>
              </form>
              <form action={reorderSectionAction}>
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="direction" value="up" />
                <button className="secondary" type="submit">
                  Up
                </button>
              </form>
              <form action={reorderSectionAction}>
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="direction" value="down" />
                <button className="secondary" type="submit">
                  Down
                </button>
              </form>
              <form action={createSectionAction} className="row">
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="parentId" value={section.id} />
                <input name="name" placeholder="Nested section" required />
                <button className="secondary" type="submit">
                  Add child
                </button>
              </form>
              <form action={deleteSectionAction} className="row">
                <input type="hidden" name="id" value={section.id} />
                <input type="hidden" name="projectId" value={id} />
                {attached || section.children.length ? (
                  <select name="strategy" defaultValue={section.parentId ? "move" : "delete"}>
                    {section.parentId ? <option value="move">Move items to parent, then delete</option> : null}
                    <option value="delete">Delete section and attached BOM/IO</option>
                  </select>
                ) : (
                  <input type="hidden" name="strategy" value="delete" />
                )}
                <button className="danger" type="submit">
                  Delete
                </button>
              </form>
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
        <form action={createSectionAction} className="panel row">
          <input type="hidden" name="projectId" value={id} />
          <input name="name" placeholder="Top-level section, e.g. Conveyance" required />
          <button type="submit">Add section</button>
        </form>
      ) : null}
      {render(tree, 0)}
    </div>
  );
}
