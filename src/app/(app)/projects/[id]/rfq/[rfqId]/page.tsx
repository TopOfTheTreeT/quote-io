import { loadProject, requirePageUser } from "@/lib/access";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { sectionPath } from "@/lib/section-path";
import Link from "next/link";

export default async function RfqDetailPage({
  params,
}: {
  params: Promise<{ id: string; rfqId: string }>;
}) {
  await requirePageUser();
  const { id, rfqId } = await params;
  const project = await loadProject(id);
  const rfq = await prisma.rfq.findFirst({
    where: { id: rfqId, projectId: id },
    include: {
      vendor: true,
      configuration: true,
      requestedBy: true,
      lines: { include: { bomLine: { include: { component: true } } } },
    },
  });
  if (!rfq) notFound();

  return (
    <div className="stack">
      <p>
        <Link href={`/projects/${id}/rfq`}>Back to RFQs</Link>
      </p>
      <h1 className="page-title">QuoteIO RFQ</h1>
      <div className="panel stack">
        <div>Vendor: {rfq.vendor.name}</div>
        <div>Project: {project.name}</div>
        <div>Configuration: {rfq.configuration.name}</div>
        <div>Requested by: {rfq.requestedBy.name}</div>
        <div>Quote by: {rfq.quoteByDate?.toISOString().slice(0, 10) ?? "—"}</div>
        <div>IO attachment: {rfq.ioMode}</div>
        <div>Scope: {rfq.scopeNotes ?? "—"}</div>
        <div className="row">
          <a className="button" href={`/api/projects/${id}/rfq/${rfq.id}/export?format=csv`}>
            Download CSV
          </a>
          <a className="button secondary" href={`/api/projects/${id}/rfq/${rfq.id}/export?format=xlsx`}>
            Download Excel
          </a>
        </div>
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Included</th>
              <th>Section</th>
              <th>Tag</th>
              <th>MPN</th>
              <th>Qty</th>
            </tr>
          </thead>
          <tbody>
            {rfq.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.included ? "Yes" : "No"}</td>
                <td>{sectionPath(line.bomLine.sectionId, project.sections)}</td>
                <td>{line.bomLine.tag ?? "—"}</td>
                <td>
                  {line.bomLine.isCustom ? line.bomLine.customMpn : line.bomLine.component?.mpn}{" "}
                  {line.bomLine.isCustom ? <span className="badge custom">Custom</span> : null}
                </td>
                <td>{line.bomLine.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
