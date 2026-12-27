import Link from "next/link";
import { ProjectTabs } from "@/components/ProjectTabs";
import { FormModal } from "@/components/FormModal";
import { createRfqAction } from "@/app/actions/rfq";
import { loadProject, requirePageUser, selectedConfigurationId } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { sectionPath } from "@/lib/section-path";

export default async function RfqListPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ config?: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const query = await searchParams;
  const project = await loadProject(id);
  const configId = selectedConfigurationId(project.configurations, query.config);
  const editable = canEditProjects(user.role);
  const [vendors, categories, lines, rfqs] = await Promise.all([
    prisma.vendor.findMany({ orderBy: { name: "asc" } }),
    prisma.componentCategory.findMany({ orderBy: { name: "asc" } }),
    configId
      ? prisma.bomLine.findMany({
          where: { configurationId: configId },
          include: { component: { include: { category: true } } },
        })
      : Promise.resolve([]),
    prisma.rfq.findMany({
      where: { projectId: id },
      include: { vendor: true, configuration: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="stack">
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="RFQs" configId={configId} />
      <div className="panel stack">
        <div className="panel-head">
          <h2>Issued RFQs</h2>
          {editable && configId ? (
            <FormModal
              title="New RFQ"
              action={createRfqAction}
              submitLabel="Create RFQ package"
              triggerLabel="New RFQ"
              wide
            >
              <input type="hidden" name="projectId" value={id} />
              <label>
                Configuration
                <select name="configurationId" defaultValue={configId}>
                  {project.configurations.map((configuration) => (
                    <option key={configuration.id} value={configuration.id}>
                      {configuration.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Vendor
                <select name="vendorId" required>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.name}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>Exclude categories</legend>
                {categories.map((category) => (
                  <label key={category.id} style={{ flexDirection: "row", alignItems: "center" }}>
                    <input type="checkbox" name="excludeCategory" value={category.id} />
                    {category.name}
                  </label>
                ))}
              </fieldset>
              <input type="hidden" name="lineSelection" value="1" />
              <fieldset>
                <legend>Include BOM lines</legend>
                {lines.map((line) => (
                  <label key={line.id} style={{ flexDirection: "row", alignItems: "center" }}>
                    <input type="checkbox" name="includeLine" value={line.id} defaultChecked />
                    {sectionPath(line.sectionId, project.sections)} · {line.tag ?? "—"} ·{" "}
                    {line.isCustom ? line.customMpn : line.component?.mpn}{" "}
                    {line.isCustom ? <span className="badge custom">Custom</span> : null}
                  </label>
                ))}
              </fieldset>
              <label>
                IO attachment
                <select name="ioMode" defaultValue="NONE">
                  <option value="NONE">Do not attach IO</option>
                  <option value="SUMMARY">IO summary</option>
                  <option value="FULL">Full IO list</option>
                </select>
              </label>
              <label>
                Quote by date
                <input type="date" name="quoteByDate" />
              </label>
              <label>
                Incoterms
                <input name="incoterms" placeholder="FCA" />
              </label>
              <label>
                Scope notes
                <textarea name="scopeNotes" rows={3} />
              </label>
            </FormModal>
          ) : null}
        </div>
        {rfqs.length ? (
          <ul>
            {rfqs.map((rfq) => (
              <li key={rfq.id}>
                <Link href={`/projects/${id}/rfq/${rfq.id}`}>
                  {rfq.vendor.name} · {rfq.configuration.name} · {rfq.createdAt.toISOString().slice(0, 10)}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No RFQ packages yet.</p>
        )}
      </div>
    </div>
  );
}
