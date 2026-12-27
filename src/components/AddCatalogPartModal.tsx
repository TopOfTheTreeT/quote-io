"use client";

import { useMemo, useState } from "react";
import { addCatalogBomLineAction } from "@/app/actions/bom-io";
import { LibraryCard } from "@/components/LibraryCard";
import { Modal } from "@/components/Modal";
import { buildSectionTree, sectionAndDescendantIds, sectionPath, type SectionNode } from "@/lib/section-path";

type CatalogPart = {
  id: string;
  manufacturer: string;
  mpn: string;
  description: string;
  approvalStatus: string;
  listPrice: number | null;
  leadTimeDays: number | null;
  imageUrl: string | null;
  datasheetUrl: string | null;
  categoryId: string;
};

type SectionOption = {
  id: string;
  label: string;
};

export function AddCatalogPartModal({
  projectId,
  configurationId,
  catalog,
  categories,
  sections,
  defaultSectionId,
}: {
  projectId: string;
  configurationId: string;
  catalog: CatalogPart[];
  categories: SectionNode[];
  sections: SectionOption[];
  defaultSectionId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [browse, setBrowse] = useState<"list" | "cards">("list");
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [selectedId, setSelectedId] = useState(catalog[0]?.id ?? "");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const categoryIds = categoryId ? new Set(sectionAndDescendantIds(categoryId, categories)) : null;
    return catalog.filter((component) => {
      if (categoryIds && !categoryIds.has(component.categoryId)) return false;
      if (!needle) return true;
      return [component.manufacturer, component.mpn, component.description].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [catalog, categories, categoryId, query]);

  const grouped = useMemo(() => {
    const walk = (nodes: Array<{ id: string; children: unknown[] }>): string[] =>
      nodes.flatMap((node) => [node.id, ...walk(node.children as Array<{ id: string; children: unknown[] }>)]);
    return walk(buildSectionTree(categories))
      .map((id) => ({
        categoryId: id,
        title: sectionPath(id, categories),
        items: filtered.filter((component) => component.categoryId === id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filtered]);

  const selected = catalog.find((component) => component.id === selectedId);
  const tree = buildSectionTree(categories);

  function openModal() {
    setBrowse("list");
    setQuery("");
    setCategoryId(undefined);
    setSelectedId(catalog[0]?.id ?? "");
    setOpen(true);
  }

  const renderTree = (nodes: Array<SectionNode & { children: unknown[] }>, depth: number) => (
    <ul style={{ listStyle: "none", margin: 0, paddingLeft: depth ? 12 : 0 }}>
      {nodes.map((node) => (
        <li key={node.id}>
          <button
            type="button"
            className={categoryId === node.id ? "selected" : ""}
            onClick={() => setCategoryId(node.id)}
          >
            {node.name}
          </button>
          {node.children.length
            ? renderTree(node.children as Array<SectionNode & { children: unknown[] }>, depth + 1)
            : null}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <button type="button" onClick={openModal}>
        Add catalog part
      </button>
      <Modal
        open={open}
        title="Add catalog part"
        onClose={() => setOpen(false)}
        size={browse === "cards" ? "xl" : "wide"}
      >
        {open ? (
          <form
            action={async (formData) => {
              await addCatalogBomLineAction(formData);
              setOpen(false);
            }}
            className="stack"
          >
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="configurationId" value={configurationId} />
            <input type="hidden" name="componentId" value={selectedId} />
            <div className="row">
              <button
                type="button"
                className={browse === "list" ? "" : "secondary"}
                onClick={() => setBrowse("list")}
              >
                List
              </button>
              <button
                type="button"
                className={browse === "cards" ? "" : "secondary"}
                onClick={() => setBrowse("cards")}
              >
                Cards
              </button>
              {selected ? (
                <span className="muted">
                  Selected: {selected.manufacturer} {selected.mpn}
                </span>
              ) : (
                <span className="muted">Select a catalog part</span>
              )}
            </div>
            {browse === "list" ? (
              <label>
                Catalog part
                <select
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.target.value)}
                  required
                >
                  {catalog.map((component) => (
                    <option key={component.id} value={component.id}>
                      {component.manufacturer} {component.mpn} — {component.description}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="stack">
                <div className="row">
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search MPN / manufacturer"
                  />
                </div>
                <div className="catalog-browse">
                  <div className="catalog-browse-tree">
                    <div className="muted" style={{ marginBottom: 8 }}>
                      Categories
                    </div>
                    <button
                      type="button"
                      className={!categoryId ? "selected" : ""}
                      onClick={() => setCategoryId(undefined)}
                    >
                      All categories
                    </button>
                    {renderTree(tree, 0)}
                  </div>
                  <div className="catalog-browse-grid stack">
                    {grouped.length === 0 ? <div className="muted">No catalog parts match these filters.</div> : null}
                    {grouped.map((group) => (
                      <section key={group.categoryId}>
                        <div className="library-section-head">
                          <h2>{group.title}</h2>
                          <span className="muted">{group.items.length}</span>
                        </div>
                        <div className="library-grid">
                          {group.items.map((component) => (
                            <button
                              key={component.id}
                              type="button"
                              className={`library-card-select${selectedId === component.id ? " selected" : ""}`}
                              onClick={() => setSelectedId(component.id)}
                              aria-pressed={selectedId === component.id}
                              aria-label={`Select ${component.manufacturer} ${component.mpn}`}
                            >
                              <LibraryCard component={component} />
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <label>
              Section
              <select name="sectionId" defaultValue={defaultSectionId} required>
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input name="quantity" type="number" min="0.01" step="0.01" defaultValue={1} />
            </label>
            <label>
              Tag
              <input name="tag" placeholder="CONV1_VFD" />
            </label>
            <label>
              Notes
              <input name="notes" />
            </label>
            <div className="row modal-actions">
              <button type="submit" disabled={!selectedId}>
                Add catalog part
              </button>
              <button type="button" className="secondary" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
