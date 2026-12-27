import { loadProject, requirePageUser } from "@/lib/access";
import { prisma } from "@/lib/db";
import { rfqLineEligible } from "@/lib/rfq-eligibility";
import { notFound } from "next/navigation";
import Link from "next/link";

export default async function RfqDetailPage({
  params,
}: {
  params: Promise<{ id: string; rfqId: string }>;
}) {
  const user = await requirePageUser();
  const { id, rfqId } = await params;
  const project = await loadProject(id);
  const rfq = await prisma.rfq.findFirst({
    where: { id: rfqId, projectId: id },
    include: {
      vendor: true,
      configuration: true,
      requestedBy: true,
      lines: true,
      ioPoints: true,
    },
  });
  if (!rfq) notFound();
  const includedCount = rfq.lines.filter((line) => rfqLineEligible(line, user.role)).length;
  const canDownload = includedCount > 0;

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
        <div>Incoterms: {rfq.incoterms ?? "—"}</div>
        <div>IO attachment: {rfq.ioMode}</div>
        <div>Included lines: {includedCount}</div>
        <div>Scope: {rfq.scopeNotes ?? "—"}</div>
        {canDownload ? (
          <div className="row">
            <a className="button" href={`/api/projects/${id}/rfq/${rfq.id}/export?format=csv`}>
              {rfq.ioMode === "NONE" ? "Download vendor CSV" : "Download vendor ZIP"}
            </a>
            <a className="button secondary" href={`/api/projects/${id}/rfq/${rfq.id}/export?format=xlsx`}>
              Download vendor Excel
            </a>
            <a
              className="button secondary"
              href={`/api/projects/${id}/rfq/${rfq.id}/export?format=csv&profile=internal`}
            >
              {rfq.ioMode === "NONE" ? "Download internal CSV" : "Download internal ZIP"}
            </a>
            <a
              className="button secondary"
              href={`/api/projects/${id}/rfq/${rfq.id}/export?format=xlsx&profile=internal`}
            >
              Download internal Excel
            </a>
          </div>
        ) : (
          <p className="muted">This package has no included lines, so downloads are blocked.</p>
        )}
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
                <td>{line.sectionPath || "—"}</td>
                <td>{line.tag ?? "—"}</td>
                <td>
                  {line.mpn || "—"} {line.isCustom ? <span className="badge custom">Custom</span> : null}
                </td>
                <td>{line.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
