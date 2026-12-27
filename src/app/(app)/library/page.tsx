import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/access";
import { APPROVAL_STATUSES } from "@/lib/constants";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; manufacturer?: string; categoryId?: string; status?: string }>;
}) {
  await requirePageUser();
  const query = await searchParams;
  const [components, categories, manufacturers] = await Promise.all([
    prisma.component.findMany({
      where: {
        ...(query.q
          ? {
              OR: [
                { mpn: { contains: query.q } },
                { description: { contains: query.q } },
                { manufacturer: { contains: query.q } },
              ],
            }
          : {}),
        ...(query.manufacturer ? { manufacturer: query.manufacturer } : {}),
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.status ? { approvalStatus: query.status as (typeof APPROVAL_STATUSES)[number] } : {}),
      },
      include: { category: true },
      orderBy: [{ manufacturer: "asc" }, { mpn: "asc" }],
    }),
    prisma.componentCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.component.findMany({ distinct: ["manufacturer"], select: { manufacturer: true } }),
  ]);

  return (
    <div className="stack">
      <h1 className="page-title">Approved component library</h1>
      <p className="muted">Catalog search by manufacturer, category, keyword, and approval status.</p>
      <form className="panel row" method="get">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Keyword, MPN, description" />
        <select name="manufacturer" defaultValue={query.manufacturer ?? ""}>
          <option value="">All manufacturers</option>
          {manufacturers.map((row) => (
            <option key={row.manufacturer}>{row.manufacturer}</option>
          ))}
        </select>
        <select name="categoryId" defaultValue={query.categoryId ?? ""}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={query.status ?? ""}>
          <option value="">All statuses</option>
          {APPROVAL_STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <button type="submit">Filter</button>
      </form>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Manufacturer</th>
              <th>MPN</th>
              <th>Description</th>
              <th>Category</th>
              <th>Status</th>
              <th>List price</th>
              <th>Lead time</th>
            </tr>
          </thead>
          <tbody>
            {components.map((component) => (
              <tr key={component.id}>
                <td>{component.manufacturer}</td>
                <td>{component.mpn}</td>
                <td>{component.description}</td>
                <td>{component.category.name}</td>
                <td>{component.approvalStatus}</td>
                <td>{component.listPrice != null ? `$${component.listPrice.toFixed(2)}` : "—"}</td>
                <td>{component.leadTimeDays != null ? `${component.leadTimeDays} d` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
