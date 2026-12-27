import Link from "next/link";
import { ProjectTabs } from "@/components/ProjectTabs";
import { FormModal } from "@/components/FormModal";
import { RfqCreateForm } from "@/components/RfqCreateForm";
import { createRfqAction } from "@/app/actions/rfq";
import { loadProject, requirePageUser, selectedConfigurationId } from "@/lib/access";
import { prisma } from "@/lib/db";
import { canEditProjects } from "@/lib/rbac";
import { rfqLineEligible } from "@/lib/rfq-eligibility";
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
  const configurationIds = project.configurations.map((configuration) => configuration.id);
  const [vendors, categories, lines, rfqs] = await Promise.all([
    prisma.vendor.findMany({ orderBy: { name: "asc" } }),
    prisma.componentCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    configurationIds.length
      ? prisma.bomLine.findMany({
          where: { configurationId: { in: configurationIds } },
          include: { component: { include: { category: true } } },
        })
      : Promise.resolve([]),
    prisma.rfq.findMany({
      where: { projectId: id },
      include: { vendor: true, configuration: true, requestedBy: true, lines: true },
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
              <RfqCreateForm
                configurations={project.configurations.map((configuration) => ({
                  id: configuration.id,
                  name: configuration.name,
                }))}
                defaultConfigId={configId}
                vendors={vendors.map((vendor) => ({ id: vendor.id, name: vendor.name }))}
                categories={categories.map((category) => ({
                  id: category.id,
                  name: category.name,
                  parentId: category.parentId,
                  sortOrder: category.sortOrder,
                }))}
                lines={lines.map((line) => ({
                  id: line.id,
                  configurationId: line.configurationId,
                  sectionPath: sectionPath(line.sectionId, project.sections),
                  tag: line.tag,
                  mpn: line.isCustom ? (line.customMpn ?? "") : (line.component?.mpn ?? ""),
                  isCustom: line.isCustom,
                  categoryId: line.component?.categoryId ?? null,
                }))}
              />
            </FormModal>
          ) : null}
        </div>
        {rfqs.length ? (
          <ul>
            {rfqs.map((rfq) => {
              const includedCount = rfq.lines.filter((line) => rfqLineEligible(line, user.role)).length;
              return (
                <li key={rfq.id}>
                  <Link href={`/projects/${id}/rfq/${rfq.id}`}>
                    {rfq.vendor.name} · {rfq.configuration.name} · {rfq.createdAt.toISOString().slice(0, 10)} ·{" "}
                    {includedCount} included · {rfq.requestedBy.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">No RFQ packages yet.</p>
        )}
      </div>
    </div>
  );
}
