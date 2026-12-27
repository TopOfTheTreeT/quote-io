"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { deleteMarkerAction, placeMarkerAction } from "@/app/actions/markers";

const LayoutViewer = dynamic(() => import("@/components/LayoutViewer").then((mod) => mod.LayoutViewer), {
  ssr: false,
  loading: () => <div className="layout-canvas muted">Loading 3D viewer…</div>,
});

type SectionLite = { id: string; name: string; parentId: string | null };
type MarkerLite = {
  id: string;
  sectionId: string;
  x: number;
  y: number;
  z: number;
  section: { name: string };
};

function sectionColor(sectionId: string) {
  let hash = 0;
  for (const char of sectionId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360} 55% 42%)`;
}

export function LayoutWorkspace({
  projectId,
  layoutId,
  glbUrl,
  sections,
  markers,
  editable,
  selectedSectionId,
}: {
  projectId: string;
  layoutId: string;
  glbUrl: string;
  sections: SectionLite[];
  markers: MarkerLite[];
  editable: boolean;
  selectedSectionId?: string;
}) {
  const topLevel = sections.filter((section) => !section.parentId);
  const [sectionId, setSectionId] = useState(selectedSectionId ?? topLevel[0]?.id ?? "");
  const [placeMode, setPlaceMode] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [viewRequest, setViewRequest] = useState<"fit" | "iso" | "top" | "front" | null>("iso");
  const [selected, setSelected] = useState(selectedSectionId);

  const viewerMarkers = useMemo(
    () =>
      markers.map((marker) => ({
        id: marker.id,
        sectionId: marker.sectionId,
        label: marker.section.name,
        x: marker.x,
        y: marker.y,
        z: marker.z,
        color: sectionColor(marker.sectionId),
      })),
    [markers],
  );

  async function handlePlace(hit: {
    x: number;
    y: number;
    z: number;
    normalX: number;
    normalY: number;
    normalZ: number;
  }) {
    if (!editable || !sectionId) return;
    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("layoutRevisionId", layoutId);
    formData.set("sectionId", sectionId);
    if (movingId) formData.set("markerId", movingId);
    formData.set("x", String(hit.x));
    formData.set("y", String(hit.y));
    formData.set("z", String(hit.z));
    formData.set("normalX", String(hit.normalX));
    formData.set("normalY", String(hit.normalY));
    formData.set("normalZ", String(hit.normalZ));
    await placeMarkerAction(formData);
    setMovingId(null);
    setPlaceMode(false);
  }

  return (
    <div className="layout-workspace">
      <div className="panel stack">
        <h2>Sections</h2>
        <p className="muted">Tags attach to top-level sections. Nested sections stay in BOM and IO.</p>
        <ul className="layout-section-list">
          {topLevel.map((section) => (
            <li key={section.id}>
              <button
                type="button"
                className={selected === section.id ? "selected" : ""}
                onClick={() => {
                  setSelected(section.id);
                  setSectionId(section.id);
                }}
              >
                {section.name}
                <span className="muted">
                  {markers.filter((marker) => marker.sectionId === section.id).length}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {editable ? (
          <div className="stack">
            <label>
              Section for next tag
              <select value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
                {topLevel.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setPlaceMode((value) => !value)}>
              {placeMode ? "Cancel place tag" : "Place section tag"}
            </button>
            {placeMode ? <p className="muted">Click the model to drop a marker.</p> : null}
          </div>
        ) : null}
        <div className="stack">
          <h3>Markers</h3>
          {markers.length === 0 ? <p className="muted">No location tags yet.</p> : null}
          {markers.map((marker) => (
            <div key={marker.id} className="row" style={{ justifyContent: "space-between" }}>
              <button type="button" className="secondary" onClick={() => setSelected(marker.sectionId)}>
                {marker.section.name}
              </button>
              {editable ? (
                <div className="row">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setMovingId(marker.id);
                      setSectionId(marker.sectionId);
                      setPlaceMode(true);
                    }}
                  >
                    Reposition
                  </button>
                  <form action={deleteMarkerAction}>
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="id" value={marker.id} />
                    <button className="danger" type="submit">
                      Delete
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div className="stack">
        <div className="row">
          <button type="button" className="secondary" onClick={() => setViewRequest("fit")}>
            Fit all
          </button>
          <button type="button" className="secondary" onClick={() => setViewRequest("iso")}>
            Iso
          </button>
          <button type="button" className="secondary" onClick={() => setViewRequest("top")}>
            Top
          </button>
          <button type="button" className="secondary" onClick={() => setViewRequest("front")}>
            Front
          </button>
        </div>
        <LayoutViewer
          glbUrl={glbUrl}
          markers={viewerMarkers}
          selectedSectionId={selected}
          placeMode={placeMode}
          onPlace={handlePlace}
          onSelectMarker={setSelected}
          viewRequest={viewRequest}
        />
      </div>
    </div>
  );
}
