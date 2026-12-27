import { ProjectTabs } from "@/components/ProjectTabs";
import { SectionTree } from "@/components/SectionTree";
import {
  addCatalogBomLineAction,
  addCustomBomLineAction,
  deleteBomLineAction,
  updateBomLineAction,
} from "@/app/actions/bom-io";
import { loadProject, requirePageUser, selectedConfigurationId } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { sectionAndDescendantIds, sectionPath } from "@/lib/section-path";

export default async function BomPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ config?: string; section?: string; view?: string; q?: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const query = await searchParams;
  const project = await loadProject(id);
  const configId = selectedConfigurationId(project.configurations, query.config);
  const editable = canEditProjects(user.role);
  const view = query.view ?? "flat";
  const sectionFilter = query.section
    ? sectionAndDescendantIds(query.section, project.sections)
    : undefined;

  const lines = configId
    ? await prisma.bomLine.findMany({
        where: {
          configurationId: configId,
          ...(sectionFilter ? { sectionId: { in: sectionFilter } } : {}),
        },
        include: { component: true, section: true },
        orderBy: [{ sortOrder: "asc" }, { tag: "asc" }],
      })
    : [];

  const catalog = await prisma.component.findMany({
    where: {
      approvalStatus: "APPROVED",
      ...(query.q
        ? {
            OR: [
              { manufacturer: { contains: query.q } },
              { mpn: { contains: query.q } },
              { description: { contains: query.q } },
            ],
          }
        : {}),
    },
    include: { category: true },
    orderBy: [{ manufacturer: "asc" }, { mpn: "asc" }],
    take: 50,
  });

  const grouped =
    view === "manufacturer"
      ? Object.groupBy(lines, (line) =>
          line.isCustom ? (line.customManufacturer ?? "Custom") : (line.component?.manufacturer ?? "Unknown"),
        )
      : view === "section"
        ? Object.groupBy(lines, (line) => sectionPath(line.sectionId, project.sections))
        : { "All lines": lines };

  return (
    <div>
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="BOM" configId={configId} />
      <div className="row" style={{ marginBottom: 12 }}>
        {project.configurations.map((configuration) => (
          <a
            key={configuration.id}
            className={`button ${configuration.id === configId ? "" : "secondary"}`}
            href={`/projects/${id}/bom?config=${configuration.id}${query.section ? `&section=${query.section}` : ""}`}
          >
            {configuration.name}
          </a>
        ))}
        <a className="button secondary" href={`/projects/${id}/bom?config=${configId}&view=flat`}>
          Flat list
        </a>
        <a className="button secondary" href={`/projects/${id}/bom?config=${configId}&view=section`}>
          By section
        </a>
        <a className="button secondary" href={`/projects/${id}/bom?config=${configId}&view=manufacturer`}>
          By manufacturer
        </a>
        {configId ? (
          <>
            <a className="button secondary" href={`/api/projects/${id}/export/bom?config=${configId}&format=csv`}>
              Export CSV
            </a>
            <a className="button secondary" href={`/api/projects/${id}/export/bom?config=${configId}&format=xlsx`}>
              Export Excel
            </a>
          </>
        ) : null}
      </div>
      <div className="workspace">
        <SectionTree
          sections={project.sections}
          selectedId={query.section}
          hrefFor={(sectionId) =>
            `/projects/${id}/bom?config=${configId ?? ""}${sectionId ? `&section=${sectionId}` : ""}&view=${view}`
          }
        />
        <div className="stack">
          {editable && configId ? (
            <div className="panel stack">
              <form className="row" method="get">
                <input type="hidden" name="config" value={configId} />
                {query.section ? <input type="hidden" name="section" value={query.section} /> : null}
                <input name="q" defaultValue={query.q ?? ""} placeholder="Search catalog MPN / manufacturer" />
                <button className="secondary" type="submit">
                  Search library
                </button>
              </form>
              <form action={addCatalogBomLineAction} className="row">
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="configurationId" value={configId} />
                <select name="componentId" required>
                  {catalog.map((component) => (
                    <option key={component.id} value={component.id}>
                      {component.manufacturer} {component.mpn} — {component.description}
                    </option>
                  ))}
                </select>
                <select name="sectionId" defaultValue={query.section ?? project.sections[0]?.id} required>
                  {project.sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {sectionPath(section.id, project.sections)}
                    </option>
                  ))}
                </select>
                <input name="quantity" type="number" min="0.01" step="0.01" defaultValue={1} />
                <input name="tag" placeholder="Tag, e.g. CONV1_VFD" />
                <button type="submit">Add catalog part</button>
              </form>
              <form action={addCustomBomLineAction} className="row">
                <input type="hidden" name="projectId" value={id} />
                <input type="hidden" name="configurationId" value={configId} />
                <select name="sectionId" defaultValue={query.section ?? project.sections[0]?.id} required>
                  {project.sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {sectionPath(section.id, project.sections)}
                    </option>
                  ))}
                </select>
                <input name="manufacturer" placeholder="Manufacturer" />
                <input name="mpn" placeholder="MPN" />
                <input name="description" placeholder="Custom description" required />
                <input name="quantity" type="number" min="0.01" step="0.01" defaultValue={1} />
                <input name="tag" placeholder="Tag" />
                <button className="secondary" type="submit">
                  Add custom line
                </button>
              </form>
            </div>
          ) : null}

          {Object.entries(grouped).map(([group, groupLines]) => (
            <div className="panel" key={group}>
              <h2>{group}</h2>
              <table>
                <thead>
                  <tr>
                    <th>Section</th>
                    <th>Tag</th>
                    <th>Manufacturer</th>
                    <th>MPN</th>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {(groupLines ?? []).map((line) => (
                    <tr key={line.id}>
                      <td>{sectionPath(line.sectionId, project.sections)}</td>
                      <td>{line.tag ?? "—"}</td>
                      <td>{line.isCustom ? line.customManufacturer : line.component?.manufacturer}</td>
                      <td>
                        {line.isCustom ? line.customMpn : line.component?.mpn}{" "}
                        {line.isCustom ? <span className="badge custom">Custom</span> : null}
                      </td>
                      <td>{line.isCustom ? line.customDescription : line.component?.description}</td>
                      <td>
                        {editable ? (
                          <form action={updateBomLineAction} className="row">
                            <input type="hidden" name="id" value={line.id} />
                            <input type="hidden" name="projectId" value={id} />
                            <input type="hidden" name="sectionId" value={line.sectionId} />
                            <input type="hidden" name="tag" value={line.tag ?? ""} />
                            <input name="quantity" type="number" step="0.01" defaultValue={line.quantity} style={{ width: 72 }} />
                            <button className="secondary" type="submit">
                              Save
                            </button>
                          </form>
                        ) : (
                          line.quantity
                        )}
                      </td>
                      <td>
                        {line.component?.listPrice != null
                          ? `$${(line.component.listPrice * line.quantity).toFixed(2)}`
                          : "—"}
                      </td>
                      <td>
                        {editable ? (
                          <form action={deleteBomLineAction}>
                            <input type="hidden" name="id" value={line.id} />
                            <input type="hidden" name="projectId" value={id} />
                            <button className="danger" type="submit">
                              Delete
                            </button>
                          </form>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
