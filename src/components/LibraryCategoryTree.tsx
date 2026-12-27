import Link from "next/link";
import { buildSectionTree, type SectionNode } from "@/lib/section-path";

export function LibraryCategoryTree({
  categories,
  selectedId,
  hrefFor,
}: {
  categories: SectionNode[];
  selectedId?: string;
  hrefFor: (categoryId?: string) => string;
}) {
  const tree = buildSectionTree(categories);
  const render = (
    nodes: Array<SectionNode & { children: unknown[] }>,
    depth: number,
  ) => (
    <ul style={{ listStyle: "none", margin: 0, paddingLeft: depth ? 12 : 0 }}>
      {nodes.map((node) => (
        <li key={node.id}>
          <Link href={hrefFor(node.id)} className={selectedId === node.id ? "selected" : ""}>
            {node.name}
          </Link>
          {node.children.length
            ? render(node.children as Array<SectionNode & { children: unknown[] }>, depth + 1)
            : null}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="panel tree">
      <div className="muted" style={{ marginBottom: 8 }}>
        Categories
      </div>
      <Link href={hrefFor(undefined)} className={!selectedId ? "selected" : ""}>
        All categories
      </Link>
      {render(tree, 0)}
    </div>
  );
}
