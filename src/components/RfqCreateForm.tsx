"use client";

import { useMemo, useState } from "react";
import { expandExcludedCategoryIds } from "@/lib/rfq-categories";

export type RfqCreateLine = {
  id: string;
  configurationId: string;
  sectionPath: string;
  tag: string | null;
  mpn: string;
  isCustom: boolean;
  categoryId: string | null;
};

export type RfqCreateCategory = {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
};

function flattenCategories(categories: RfqCreateCategory[]) {
  const byParent = new Map<string | null, RfqCreateCategory[]>();
  for (const category of categories) {
    const list = byParent.get(category.parentId) ?? [];
    list.push(category);
    byParent.set(category.parentId, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }
  const rows: Array<RfqCreateCategory & { depth: number }> = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const category of byParent.get(parentId) ?? []) {
      rows.push({ ...category, depth });
      walk(category.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

export function RfqCreateForm({
  configurations,
  defaultConfigId,
  vendors,
  categories,
  lines,
}: {
  configurations: Array<{ id: string; name: string }>;
  defaultConfigId: string;
  vendors: Array<{ id: string; name: string }>;
  categories: RfqCreateCategory[];
  lines: RfqCreateLine[];
}) {
  const [configurationId, setConfigurationId] = useState(defaultConfigId);
  const [excluded, setExcluded] = useState<string[]>([]);
  const configLines = useMemo(
    () => lines.filter((line) => line.configurationId === configurationId),
    [lines, configurationId],
  );
  const [includedIds, setIncludedIds] = useState<string[]>(() =>
    lines.filter((line) => line.configurationId === defaultConfigId).map((line) => line.id),
  );
  const excludedSet = useMemo(
    () => expandExcludedCategoryIds(excluded, categories),
    [excluded, categories],
  );
  const categoryRows = useMemo(() => flattenCategories(categories), [categories]);
  const previewLines = configLines.filter(
    (line) => includedIds.includes(line.id) && !(line.categoryId && excludedSet.has(line.categoryId)),
  );

  function switchConfiguration(nextId: string) {
    setConfigurationId(nextId);
    setIncludedIds(lines.filter((line) => line.configurationId === nextId).map((line) => line.id));
  }

  function toggleCategory(categoryId: string, checked: boolean) {
    setExcluded((current) =>
      checked ? [...current, categoryId] : current.filter((id) => id !== categoryId),
    );
  }

  function toggleLine(lineId: string, checked: boolean) {
    setIncludedIds((current) =>
      checked ? [...current, lineId] : current.filter((id) => id !== lineId),
    );
  }

  return (
    <>
      <label>
        Configuration
        <select
          name="configurationId"
          value={configurationId}
          onChange={(event) => switchConfiguration(event.target.value)}
        >
          {configurations.map((configuration) => (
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
        {categoryRows.map((category) => (
          <label
            key={category.id}
            style={{ flexDirection: "row", alignItems: "center", paddingLeft: category.depth * 16 }}
          >
            <input
              type="checkbox"
              name="excludeCategory"
              value={category.id}
              checked={excluded.includes(category.id) || excludedSet.has(category.id)}
              onChange={(event) => toggleCategory(category.id, event.target.checked)}
            />
            {category.name}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Include BOM lines</legend>
        <p className="muted">
          {previewLines.length} line{previewLines.length === 1 ? "" : "s"} will go to the vendor.
          Lines added after this form opened are included unless their category is excluded.
        </p>
        {configLines.map((line) => {
          const categoryExcluded = Boolean(line.categoryId && excludedSet.has(line.categoryId));
          return (
            <label key={line.id} style={{ flexDirection: "row", alignItems: "center" }}>
              <input type="hidden" name="knownLine" value={line.id} />
              <input
                type="checkbox"
                name="includeLine"
                value={line.id}
                checked={includedIds.includes(line.id) && !categoryExcluded}
                disabled={categoryExcluded}
                onChange={(event) => toggleLine(line.id, event.target.checked)}
              />
              {line.sectionPath} · {line.tag ?? "—"} · {line.mpn || "—"}{" "}
              {line.isCustom ? <span className="badge custom">Custom</span> : null}
              {categoryExcluded ? <span className="badge warn">Category excluded</span> : null}
            </label>
          );
        })}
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
    </>
  );
}
