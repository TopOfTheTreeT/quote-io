import { sectionAndDescendantIds } from "@/lib/section-path";

type CategoryLite = { id: string; parentId: string | null };

export function expandExcludedCategoryIds(
  excludedIds: Iterable<string>,
  categories: CategoryLite[],
): Set<string> {
  const expanded = new Set<string>();
  for (const categoryId of excludedIds) {
    for (const id of sectionAndDescendantIds(categoryId, categories)) {
      expanded.add(id);
    }
  }
  return expanded;
}

export function categoryIsExcluded(
  categoryId: string | null | undefined,
  excludedIds: Set<string>,
  categories: CategoryLite[],
) {
  if (!categoryId) return false;
  return expandExcludedCategoryIds(excludedIds, categories).has(categoryId);
}
