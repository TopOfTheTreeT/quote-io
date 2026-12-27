import { ProjectTabs } from "@/components/ProjectTabs";
import { LayoutUploadForm } from "@/components/LayoutUploadForm";
import { LayoutWorkspace } from "@/components/LayoutWorkspace";
import { LayoutStatusPoller } from "@/components/LayoutStatusPoller";
import { loadProject, requirePageUser } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { retryLayoutConversionAction } from "@/app/actions/projects";

export default async function LayoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const query = await searchParams;
  const project = await loadProject(id);
  const editable = canEditProjects(user.role);
  const layout = await prisma.layoutRevision.findFirst({
    where: { projectId: id, isActive: true },
    include: {
      uploadedBy: true,
      markers: { include: { section: true }, orderBy: { placedAt: "asc" } },
    },
  });
  const converting = layout?.status === "PENDING" || layout?.status === "PROCESSING";

  return (
    <div className="stack">
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="Layout" />
      <LayoutStatusPoller active={Boolean(converting)} />
      <div className="panel stack">
        <div className="panel-head">
          <h2>Cell layout</h2>
          {layout ? (
            <a className="button secondary" href={`/api/projects/${id}/export/markers`}>
              Export marker CSV
            </a>
          ) : null}
        </div>
        <p className="muted">
          Layout is optional. BOM, IO, and RFQ work without a 3D model. Coordinates are stored in millimeters when
          conversion reports units.
        </p>
        {layout ? (
          <dl className="detail-list">
            <dt>File</dt>
            <dd>{layout.filename}</dd>
            <dt>Revision</dt>
            <dd>{layout.revision}</dd>
            <dt>Status</dt>
            <dd>{layout.status}</dd>
            <dt>Units</dt>
            <dd>{layout.units ?? "unknown"}</dd>
            <dt>Uploaded by</dt>
            <dd>{layout.uploadedBy.name}</dd>
            {layout.error ? (
              <>
                <dt>Conversion error</dt>
                <dd>{layout.error}</dd>
              </>
            ) : null}
          </dl>
        ) : (
          <p className="muted">No layout uploaded yet.</p>
        )}
        {editable ? <LayoutUploadForm projectId={id} /> : null}
        {editable && layout?.status === "FAILED" ? (
          <form action={retryLayoutConversionAction}>
            <input type="hidden" name="projectId" value={id} />
            <input type="hidden" name="layoutId" value={layout.id} />
            <button type="submit">Retry conversion</button>
          </form>
        ) : null}
      </div>
      {layout?.status === "READY" ? (
        <LayoutWorkspace
          projectId={id}
          layoutId={layout.id}
          glbUrl={`/api/projects/${id}/layout/glb?r=${layout.revision}`}
          sections={project.sections}
          markers={layout.markers}
          editable={editable}
          selectedSectionId={query.section}
        />
      ) : converting ? (
        <div className="panel">Converting STEP to GLB… this can take a minute for larger assemblies.</div>
      ) : null}
    </div>
  );
}
