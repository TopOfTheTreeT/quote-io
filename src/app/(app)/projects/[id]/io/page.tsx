import { ProjectTabs } from "@/components/ProjectTabs";
import { SectionTree } from "@/components/SectionTree";
import { deleteIoPointAction, saveIoPointAction } from "@/app/actions/bom-io";
import { loadProject, requirePageUser, selectedConfigurationId } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { DATA_TYPES, IO_DIRECTION_LABELS, IO_DIRECTIONS, IO_TYPE_LABELS, IO_TYPES } from "@/lib/constants";
import { sectionAndDescendantIds, sectionPath } from "@/lib/section-path";

export default async function IoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ config?: string; section?: string; type?: string; unassigned?: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const query = await searchParams;
  const project = await loadProject(id);
  const configId = selectedConfigurationId(project.configurations, query.config);
  const editable = canEditProjects(user.role);
  const sectionFilter = query.section
    ? sectionAndDescendantIds(query.section, project.sections)
    : undefined;

  const points = configId
    ? await prisma.ioPoint.findMany({
        where: {
          configurationId: configId,
          ...(sectionFilter ? { sectionId: { in: sectionFilter } } : {}),
          ...(query.type ? { type: query.type as (typeof IO_TYPES)[number] } : {}),
          ...(query.unassigned === "1" ? { bomLineId: null } : {}),
        },
        include: { bomLine: { include: { component: true } } },
        orderBy: { tag: "asc" },
      })
    : [];
  const devices = configId
    ? await prisma.bomLine.findMany({
        where: { configurationId: configId },
        include: { component: true },
        orderBy: { tag: "asc" },
      })
    : [];
  const tagCounts = points.reduce<Record<string, number>>((acc, point) => {
    acc[point.tag] = (acc[point.tag] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="IO" configId={configId} />
      <div className="row" style={{ marginBottom: 12 }}>
        {project.configurations.map((configuration) => (
          <a
            key={configuration.id}
            className={`button ${configuration.id === configId ? "" : "secondary"}`}
            href={`/projects/${id}/io?config=${configuration.id}`}
          >
            {configuration.name}
          </a>
        ))}
        <a className="button secondary" href={`/projects/${id}/io?config=${configId}&unassigned=1`}>
          Unassigned device
        </a>
        {IO_TYPES.map((type) => (
          <a key={type} className="button secondary" href={`/projects/${id}/io?config=${configId}&type=${type}`}>
            {IO_TYPE_LABELS[type]}
          </a>
        ))}
        {configId ? (
          <>
            <a className="button secondary" href={`/api/projects/${id}/export/io?config=${configId}&format=csv`}>
              Export CSV
            </a>
            <a className="button secondary" href={`/api/projects/${id}/export/io?config=${configId}&format=xlsx`}>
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
            `/projects/${id}/io?config=${configId ?? ""}${sectionId ? `&section=${sectionId}` : ""}`
          }
        />
        <div className="stack">
          {editable && configId ? (
            <form action={saveIoPointAction} className="panel row">
              <input type="hidden" name="projectId" value={id} />
              <input type="hidden" name="configurationId" value={configId} />
              <input name="tag" placeholder="IO tag, e.g. Gripper_Closed" required />
              <select name="type" defaultValue="DI">
                {IO_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {IO_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
              <select name="direction" defaultValue="INPUT">
                {IO_DIRECTIONS.map((direction) => (
                  <option key={direction} value={direction}>
                    {IO_DIRECTION_LABELS[direction]}
                  </option>
                ))}
              </select>
              <select name="dataType" defaultValue="BOOL">
                {DATA_TYPES.map((dataType) => (
                  <option key={dataType}>{dataType}</option>
                ))}
              </select>
              <select name="sectionId" defaultValue={query.section ?? project.sections[0]?.id} required>
                {project.sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {sectionPath(section.id, project.sections)}
                  </option>
                ))}
              </select>
              <select name="bomLineId" defaultValue="">
                <option value="">Device not assigned</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.tag ?? device.component?.mpn ?? device.customMpn ?? device.id}
                  </option>
                ))}
              </select>
              <input name="channelRef" placeholder="Channel" />
              <input name="description" placeholder="Description" />
              <button type="submit">Add IO point</button>
            </form>
          ) : null}
          <div className="panel">
            <table>
              <thead>
                <tr>
                  <th>Section</th>
                  <th>IO tag</th>
                  <th>Type</th>
                  <th>Dir</th>
                  <th>Device</th>
                  <th>Channel</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.id}>
                    <td>{sectionPath(point.sectionId, project.sections)}</td>
                    <td>
                      {point.tag}{" "}
                      {tagCounts[point.tag] > 1 ? <span className="badge warn">Duplicate tag</span> : null}
                      {!point.bomLineId ? <span className="badge warn">Device not assigned</span> : null}
                    </td>
                    <td>{IO_TYPE_LABELS[point.type]}</td>
                    <td>{IO_DIRECTION_LABELS[point.direction]}</td>
                    <td>{point.bomLine?.tag ?? point.bomLine?.component?.mpn ?? "—"}</td>
                    <td>{point.channelRef ?? "—"}</td>
                    <td>
                      {editable ? (
                        <form action={deleteIoPointAction}>
                          <input type="hidden" name="id" value={point.id} />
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
        </div>
      </div>
    </div>
  );
}
