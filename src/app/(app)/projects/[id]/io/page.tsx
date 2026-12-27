import { ProjectTabs } from "@/components/ProjectTabs";
import { SectionTree } from "@/components/SectionTree";
import { DeleteButton } from "@/components/DeleteButton";
import { FormModal } from "@/components/FormModal";
import { deleteIoPointAction, saveIoPointAction } from "@/app/actions/bom-io";
import { loadProject, requirePageUser, selectedConfigurationId } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { DATA_TYPES, IO_DIRECTION_LABELS, IO_DIRECTIONS, IO_TYPE_LABELS, IO_TYPES } from "@/lib/constants";
import { deviceCategoryNames, ioMappingWarnings, isIoCapableDevice } from "@/lib/io-mapping";
import { sectionAndDescendantIds, sectionPath } from "@/lib/section-path";

function IoPointFields({
  projectId,
  configurationId,
  point,
  sections,
  devices,
  defaultSectionId,
}: {
  projectId: string;
  configurationId: string;
  point?: {
    id: string;
    tag: string;
    type: string;
    direction: string;
    dataType: string | null;
    description: string | null;
    notes: string | null;
    sectionId: string;
    bomLineId: string | null;
    channelRef: string | null;
  };
  sections: Array<{ id: string; name: string; parentId: string | null; sortOrder: number }>;
  devices: Array<{
    id: string;
    tag: string | null;
    customMpn: string | null;
    component: { mpn: string } | null;
  }>;
  defaultSectionId?: string;
}) {
  return (
    <>
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="configurationId" value={configurationId} />
      {point ? <input type="hidden" name="id" value={point.id} /> : null}
      <label>
        IO tag
        <input name="tag" defaultValue={point?.tag ?? ""} placeholder="Gripper_Closed" required />
      </label>
      <label>
        Type
        <select name="type" defaultValue={point?.type ?? "DI"}>
          {IO_TYPES.map((type) => (
            <option key={type} value={type}>
              {IO_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Direction
        <select name="direction" defaultValue={point?.direction ?? "INPUT"}>
          {IO_DIRECTIONS.map((direction) => (
            <option key={direction} value={direction}>
              {IO_DIRECTION_LABELS[direction]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Data type
        <select name="dataType" defaultValue={point?.dataType ?? "BOOL"}>
          {DATA_TYPES.map((dataType) => (
            <option key={dataType}>{dataType}</option>
          ))}
        </select>
      </label>
      <label>
        Section
        <select name="sectionId" defaultValue={point?.sectionId ?? defaultSectionId} required>
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {sectionPath(section.id, sections)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Device
        <select name="bomLineId" defaultValue={point?.bomLineId ?? ""}>
          <option value="">Device not assigned</option>
          {devices.map((device) => (
            <option key={device.id} value={device.id}>
              {device.tag ?? device.component?.mpn ?? device.customMpn ?? device.id}
            </option>
          ))}
        </select>
      </label>
      <label>
        Channel
        <input name="channelRef" defaultValue={point?.channelRef ?? ""} />
      </label>
      <label>
        Description
        <input name="description" defaultValue={point?.description ?? ""} />
      </label>
      <label>
        Notes
        <input name="notes" defaultValue={point?.notes ?? ""} />
      </label>
    </>
  );
}

export default async function IoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    config?: string;
    section?: string;
    type?: string;
    unassigned?: string;
    device?: string;
    warn?: string;
  }>;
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
          ...(query.device ? { bomLineId: query.device } : {}),
        },
        include: { bomLine: { include: { component: true } } },
        orderBy: { tag: "asc" },
      })
    : [];
  const [allDevices, categories, allPoints] = configId
    ? await Promise.all([
        prisma.bomLine.findMany({
          where: { configurationId: configId },
          include: { component: true },
          orderBy: { tag: "asc" },
        }),
        prisma.componentCategory.findMany({ select: { id: true, name: true, parentId: true } }),
        prisma.ioPoint.findMany({
          where: { configurationId: configId },
          select: { id: true, tag: true, type: true, direction: true, bomLineId: true, channelRef: true },
        }),
      ])
    : [[], [], []];
  const devices = allDevices.filter((device) => isIoCapableDevice(device, categories));
  const tagCounts = points.reduce<Record<string, number>>((acc, point) => {
    acc[point.tag] = (acc[point.tag] ?? 0) + 1;
    return acc;
  }, {});
  const warningsById = Object.fromEntries(
    allPoints.map((point) => {
      const device = allDevices.find((line) => line.id === point.bomLineId);
      return [
        point.id,
        ioMappingWarnings({
          type: point.type,
          direction: point.direction,
          bomLineId: point.bomLineId,
          channelRef: point.channelRef,
          deviceCategoryNames: deviceCategoryNames(device?.component?.categoryId, categories),
          occupied: allPoints,
          pointId: point.id,
        }),
      ];
    }),
  );

  return (
    <div>
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="IO" configId={configId} />
      {query.warn ? <p className="form-error">{query.warn}</p> : null}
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
        {devices.map((device) => (
          <a
            key={device.id}
            className={`button ${query.device === device.id ? "" : "secondary"}`}
            href={`/projects/${id}/io?config=${configId}&device=${device.id}`}
          >
            {device.tag ?? device.component?.mpn ?? device.customMpn ?? "Device"}
          </a>
        ))}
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
            <div className="panel">
              <div className="panel-head">
                <h2>IO points</h2>
                <FormModal
                  title="Add IO point"
                  action={saveIoPointAction}
                  submitLabel="Add IO point"
                  triggerLabel="Add IO point"
                  wide
                >
                  <IoPointFields
                    projectId={id}
                    configurationId={configId}
                    sections={project.sections}
                    devices={devices}
                    defaultSectionId={query.section ?? project.sections[0]?.id}
                  />
                </FormModal>
              </div>
            </div>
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
                      {(warningsById[point.id] ?? []).map((warning) => (
                        <span key={warning} className="badge warn">
                          {warning}
                        </span>
                      ))}
                    </td>
                    <td>{IO_TYPE_LABELS[point.type]}</td>
                    <td>{IO_DIRECTION_LABELS[point.direction]}</td>
                    <td>{point.bomLine?.tag ?? point.bomLine?.component?.mpn ?? "—"}</td>
                    <td>{point.channelRef ?? "—"}</td>
                    <td>
                      {editable && configId ? (
                        <div className="row-actions">
                          <FormModal
                            title={`Edit ${point.tag}`}
                            action={saveIoPointAction}
                            submitLabel="Save IO point"
                            triggerIcon="edit"
                            triggerAriaLabel={`Edit ${point.tag}`}
                            wide
                          >
                            <IoPointFields
                              projectId={id}
                              configurationId={configId}
                              point={point}
                              sections={project.sections}
                              devices={
                                point.bomLineId && !devices.some((device) => device.id === point.bomLineId)
                                  ? [...devices, ...allDevices.filter((device) => device.id === point.bomLineId)]
                                  : devices
                              }
                            />
                          </FormModal>
                          <DeleteButton
                            action={deleteIoPointAction}
                            title={`Delete ${point.tag}`}
                            message={`Delete IO point ${point.tag}? This cannot be undone.`}
                            ariaLabel={`Delete ${point.tag}`}
                          >
                            <input type="hidden" name="id" value={point.id} />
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
        </div>
      </div>
    </div>
  );
}
