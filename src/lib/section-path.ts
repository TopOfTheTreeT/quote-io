export type SectionNode = {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
};

export function sectionPath(
  sectionId: string,
  sections: Pick<SectionNode, "id" | "name" | "parentId">[],
): string {
  const byId = new Map(sections.map((section) => [section.id, section]));
  const parts: string[] = [];
  let current = byId.get(sectionId);
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    parts.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return parts.join(" / ");
}

export function descendantIds(
  sectionId: string,
  sections: Pick<SectionNode, "id" | "parentId">[],
): string[] {
  const children = sections.filter((section) => section.parentId === sectionId);
  return children.flatMap((child) => [child.id, ...descendantIds(child.id, sections)]);
}

export function sectionAndDescendantIds(
  sectionId: string,
  sections: Pick<SectionNode, "id" | "parentId">[],
): string[] {
  return [sectionId, ...descendantIds(sectionId, sections)];
}

export function buildSectionTree<T extends SectionNode>(sections: T[]) {
  const byParent = new Map<string | null, T[]>();
  for (const section of sections) {
    const key = section.parentId;
    const list = byParent.get(key) ?? [];
    list.push(section);
    byParent.set(key, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }
  type TreeNode = T & { children: TreeNode[] };
  const attach = (parentId: string | null): TreeNode[] =>
    (byParent.get(parentId) ?? []).map((section) => ({
      ...section,
      children: attach(section.id),
    }));
  return attach(null);
}
