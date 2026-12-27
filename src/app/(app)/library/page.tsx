import { LibraryCard } from "@/components/LibraryCard";
import { LibraryCategoryTree } from "@/components/LibraryCategoryTree";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/access";
import { APPROVAL_STATUSES } from "@/lib/constants";
import { buildSectionTree, sectionAndDescendantIds, sectionPath } from "@/lib/section-path";

type LibraryQuery = {
  q?: string;
  manufacturer?: string;
  categoryId?: string;
  status?: string;
  view?: string;
};

function libraryHref(query: LibraryQuery, patch: Partial<LibraryQuery> = {}) {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.manufacturer) params.set("manufacturer", next.manufacturer);
  if (next.categoryId) params.set("categoryId", next.categoryId);
  if (next.status) params.set("status", next.status);
  else if (next.status === "") params.set("status", "ALL");
  if (next.view && next.view !== "cards") params.set("view", next.view);
  const encoded = params.toString();
  return encoded ? `/library?${encoded}` : "/library";
}

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<LibraryQuery>;
}) {
  await requirePageUser();
  const query = await searchParams;
  const view = query.view === "table" ? "table" : "cards";
  const statusFilter = query.status === undefined ? "APPROVED" : query.status === "ALL" ? "" : query.status;
  const [categories, manufacturers] = await Promise.all([
    prisma.componentCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.component.findMany({ distinct: ["manufacturer"], select: { manufacturer: true } }),
  ]);
  const categoryIds = query.categoryId ? sectionAndDescendantIds(query.categoryId, categories) : undefined;
  const components = await prisma.component.findMany({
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
      ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
      ...(statusFilter ? { approvalStatus: statusFilter as (typeof APPROVAL_STATUSES)[number] } : {}),
    },
    include: { category: true },
    orderBy: [{ manufacturer: "asc" }, { mpn: "asc" }],
  });

  const orderedCategoryIds = (() => {
    const walk = (
      nodes: Array<{ id: string; children: unknown[] }>,
    ): string[] => nodes.flatMap((node) => [node.id, ...walk(node.children as Array<{ id: string; children: unknown[] }>)]);
    return walk(buildSectionTree(categories));
  })();
  const grouped = orderedCategoryIds
    .map((categoryId) => ({
      categoryId,
      title: sectionPath(categoryId, categories),
      items: components.filter((component) => component.categoryId === categoryId),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="stack">
      <h1 className="page-title">Approved component library</h1>
      <p className="muted">Browse approved hardware by category, manufacturer, keyword, and approval status.</p>
      <form className="panel row" method="get">
        {view === "table" ? <input type="hidden" name="view" value="table" /> : null}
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
              {sectionPath(category.id, categories)}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={statusFilter || "ALL"}>
          <option value="ALL">All statuses</option>
          {APPROVAL_STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <button type="submit">Filter</button>
      </form>
      <div className="row">
        <a className={`button ${view === "cards" ? "" : "secondary"}`} href={libraryHref(query, { view: "cards" })}>
          Cards
        </a>
        <a className={`button ${view === "table" ? "" : "secondary"}`} href={libraryHref(query, { view: "table" })}>
          Table
        </a>
        <span className="muted">
          {components.length} {components.length === 1 ? "part" : "parts"}
        </span>
      </div>
      <div className="workspace">
        <LibraryCategoryTree
          categories={categories}
          selectedId={query.categoryId}
          hrefFor={(categoryId) => libraryHref(query, { categoryId })}
        />
        {view === "table" ? (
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
                    <td>{sectionPath(component.categoryId, categories)}</td>
                    <td>{component.approvalStatus}</td>
                    <td>{component.listPrice != null ? `$${component.listPrice.toFixed(2)}` : "—"}</td>
                    <td>{component.leadTimeDays != null ? `${component.leadTimeDays} d` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="stack">
            {grouped.length === 0 ? <div className="panel muted">No catalog parts match these filters.</div> : null}
            {grouped.map((group) => (
              <section className="library-section" key={group.categoryId}>
                <div className="library-section-head">
                  <h2>{group.title}</h2>
                  <span className="muted">{group.items.length}</span>
                </div>
                <div className="library-grid">
                  {group.items.map((component) => (
                    <LibraryCard key={component.id} component={component} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
