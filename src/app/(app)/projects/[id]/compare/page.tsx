import { ProjectTabs } from "@/components/ProjectTabs";
import { loadProject, requirePageUser } from "@/lib/access";
import { prisma } from "@/lib/db";
import { IO_TYPES } from "@/lib/constants";

function lineKey(line: {
  isCustom: boolean;
  customMpn: string | null;
  tag: string | null;
  component: { manufacturer: string; mpn: string } | null;
}) {
  if (line.isCustom) return `custom:${line.customMpn ?? ""}:${line.tag ?? ""}`;
  return `${line.component?.manufacturer ?? ""}:${line.component?.mpn ?? ""}`;
}

export default async function ComparePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser();
  const { id } = await params;
  const project = await loadProject(id);
  const configs = await prisma.configuration.findMany({
    where: { projectId: id },
    include: {
      bomLines: { include: { component: true } },
      ioPoints: true,
    },
    orderBy: { createdAt: "asc" },
  });
  const baseline = configs.find((configuration) => configuration.isBaseline) ?? configs[0];
  const others = configs.filter((configuration) => configuration.id !== baseline?.id);

  const keys = new Set<string>();
  for (const configuration of configs) {
    for (const line of configuration.bomLines) keys.add(lineKey(line));
  }

  return (
    <div className="stack">
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="Compare" />
      <p className="muted">
        Baseline: {baseline?.name ?? "none"}. BOM diff is keyed by manufacturer + MPN (custom lines by MPN/tag).
      </p>
      <div className="row">
        <a className="button secondary" href={`/api/projects/${id}/export/compare?format=csv`}>
          Export CSV
        </a>
        <a className="button secondary" href={`/api/projects/${id}/export/compare?format=xlsx`}>
          Export Excel
        </a>
      </div>
      <div className="panel">
        <h2>BOM diff vs baseline</h2>
        <table>
          <thead>
            <tr>
              <th>Part</th>
              {configs.map((configuration) => (
                <th key={configuration.id}>{configuration.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...keys].sort().map((key) => (
              <tr key={key}>
                <td>{key}</td>
                {configs.map((configuration) => {
                  const qty = configuration.bomLines
                    .filter((line) => lineKey(line) === key)
                    .reduce((sum, line) => sum + line.quantity, 0);
                  const baseQty =
                    baseline?.bomLines
                      .filter((line) => lineKey(line) === key)
                      .reduce((sum, line) => sum + line.quantity, 0) ?? 0;
                  let change: string | null = null;
                  if (configuration.id !== baseline?.id) {
                    if (baseQty === 0 && qty > 0) change = "added";
                    else if (baseQty > 0 && qty === 0) change = "removed";
                    else if (qty !== baseQty) change = "changed";
                  }
                  return (
                    <td key={configuration.id}>
                      {qty || "—"} {change ? <span className="badge warn">{change}</span> : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>IO count diff</h2>
        <table>
          <thead>
            <tr>
              <th>Type</th>
              {configs.map((configuration) => (
                <th key={configuration.id}>{configuration.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {IO_TYPES.map((type) => (
              <tr key={type}>
                <td>{type}</td>
                {configs.map((configuration) => (
                  <td key={configuration.id}>
                    {configuration.ioPoints.filter((point) => point.type === type).length}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>Price / lead time rollup</h2>
        <table>
          <thead>
            <tr>
              <th>Configuration</th>
              <th>Catalog extended price</th>
              <th>Max lead time (days)</th>
            </tr>
          </thead>
          <tbody>
            {configs.map((configuration) => {
              const price = configuration.bomLines.reduce((sum, line) => {
                if (line.component?.listPrice == null) return sum;
                return sum + line.component.listPrice * line.quantity;
              }, 0);
              const lead = Math.max(
                0,
                ...configuration.bomLines.map((line) => line.component?.leadTimeDays ?? 0),
              );
              return (
                <tr key={configuration.id}>
                  <td>{configuration.name}</td>
                  <td>${price.toFixed(2)}</td>
                  <td>{lead || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {others.length === 0 ? <p className="muted">Add a second configuration to compare alternatives.</p> : null}
      </div>
    </div>
  );
}
