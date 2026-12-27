import { ProjectTabs } from "@/components/ProjectTabs";
import { SectionTree } from "@/components/SectionTree";
import { AddCatalogPartModal } from "@/components/AddCatalogPartModal";
import { DeleteButton } from "@/components/DeleteButton";
import { FormModal } from "@/components/FormModal";
import {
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
  searchParams: Promise<{ config?: string; section?: string; view?: string }>;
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

  const [catalog, categories] = await Promise.all([
    prisma.component.findMany({
      where: { approvalStatus: "APPROVED" },
      orderBy: [{ manufacturer: "asc" }, { mpn: "asc" }],
    }),
    prisma.componentCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  const grouped =
    view === "manufacturer"
      ? Object.groupBy(lines, (line) =>
          line.isCustom ? (line.customManufacturer ?? "Custom") : (line.component?.manufacturer ?? "Unknown"),
        )
      : view === "section"
        ? Object.groupBy(lines, (line) => sectionPath(line.sectionId, project.sections))
        : { "All lines": lines };

  const defaultSectionId = query.section ?? project.sections[0]?.id;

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
              <div className="panel-head">
                <h2>Add BOM lines</h2>
                <div className="row">
                  <AddCatalogPartModal
                    projectId={id}
                    configurationId={configId}
                    catalog={catalog}
                    categories={categories}
                    sections={project.sections.map((section) => ({
                      id: section.id,
                      label: sectionPath(section.id, project.sections),
                    }))}
                    defaultSectionId={defaultSectionId}
                  />
                  <FormModal
                    title="Add custom line"
                    action={addCustomBomLineAction}
                    submitLabel="Add custom line"
                    triggerLabel="Add custom line"
                    triggerClassName="secondary"
                    wide
                  >
                    <input type="hidden" name="projectId" value={id} />
                    <input type="hidden" name="configurationId" value={configId} />
                    <label>
                      Section
                      <select name="sectionId" defaultValue={defaultSectionId} required>
                        {project.sections.map((section) => (
                          <option key={section.id} value={section.id}>
                            {sectionPath(section.id, project.sections)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Manufacturer
                      <input name="manufacturer" />
                    </label>
                    <label>
                      MPN
                      <input name="mpn" />
                    </label>
                    <label>
                      Description
                      <input name="description" required />
                    </label>
                    <label>
                      Quantity
                      <input name="quantity" type="number" min="0.01" step="0.01" defaultValue={1} />
                    </label>
                    <label>
                      Tag
                      <input name="tag" />
                    </label>
                    <label>
                      Notes
                      <input name="notes" />
                    </label>
                  </FormModal>
                </div>
              </div>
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
                    <th>Notes</th>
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
                      <td>{line.quantity}</td>
                      <td>{line.notes ?? "—"}</td>
                      <td>
                        {line.component?.listPrice != null
                          ? `$${(line.component.listPrice * line.quantity).toFixed(2)}`
                          : "—"}
                      </td>
                      <td>
                        {editable ? (
                          <div className="row-actions">
                            <FormModal
                              title={`Edit ${line.tag ?? line.component?.mpn ?? line.customMpn ?? "BOM line"}`}
                              action={updateBomLineAction}
                              submitLabel="Save line"
                              triggerIcon="edit"
                              triggerAriaLabel={`Edit ${line.tag ?? line.component?.mpn ?? "BOM line"}`}
                            >
                              <input type="hidden" name="id" value={line.id} />
                              <input type="hidden" name="projectId" value={id} />
                              <input type="hidden" name="configurationId" value={configId ?? ""} />
                              <label>
                                Section
                                <select name="sectionId" defaultValue={line.sectionId} required>
                                  {project.sections.map((section) => (
                                    <option key={section.id} value={section.id}>
                                      {sectionPath(section.id, project.sections)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                Tag
                                <input name="tag" defaultValue={line.tag ?? ""} />
                              </label>
                              <label>
                                Quantity
                                <input name="quantity" type="number" step="0.01" defaultValue={line.quantity} />
                              </label>
                              <label>
                                Notes
                                <input name="notes" defaultValue={line.notes ?? ""} />
                              </label>
                            </FormModal>
                            <DeleteButton
                              action={deleteBomLineAction}
                              title="Delete BOM line"
                              message={`Delete ${line.tag ?? line.component?.mpn ?? line.customMpn ?? "this BOM line"}? Linked IO points will be unassigned.`}
                              ariaLabel={`Delete ${line.tag ?? line.component?.mpn ?? "BOM line"}`}
                            >
                              <input type="hidden" name="id" value={line.id} />
                              <input type="hidden" name="projectId" value={id} />
                            </DeleteButton>
                          </div>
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
