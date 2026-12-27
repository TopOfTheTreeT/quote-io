"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";

export type ViewerMarker = {
  id: string;
  sectionId: string;
  label: string;
  x: number;
  y: number;
  z: number;
  color: string;
};

export function LayoutViewer({
  glbUrl,
  markers,
  selectedSectionId,
  placeMode,
  onPlace,
  onSelectMarker,
  viewRequest,
}: {
  glbUrl: string;
  markers: ViewerMarker[];
  selectedSectionId?: string;
  placeMode: boolean;
  onPlace: (hit: { x: number; y: number; z: number; normalX: number; normalY: number; normalZ: number }) => void;
  onSelectMarker: (sectionId: string) => void;
  viewRequest: "fit" | "iso" | "top" | "front" | null;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    labelRenderer: CSS2DRenderer;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    scene: THREE.Scene;
    model: THREE.Object3D | null;
    markerGroup: THREE.Group;
    raycaster: THREE.Raycaster;
  } | null>(null);
  const markersRef = useRef(markers);
  const selectedRef = useRef(selectedSectionId);
  const placeRef = useRef(placeMode);
  const onPlaceRef = useRef(onPlace);
  const onSelectRef = useRef(onSelectMarker);
  useEffect(() => {
    markersRef.current = markers;
    selectedRef.current = selectedSectionId;
    placeRef.current = placeMode;
    onPlaceRef.current = onPlace;
    onSelectRef.current = onSelectMarker;
  }, [markers, selectedSectionId, placeMode, onPlace, onSelectMarker]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#eef2f4");
    const camera = new THREE.PerspectiveCamera(50, mount.clientWidth / Math.max(mount.clientHeight, 1), 1, 100000);
    camera.up.set(0, 0, 1);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);
    const labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(mount.clientWidth, mount.clientHeight);
    labelRenderer.domElement.className = "layout-css2d";
    mount.appendChild(labelRenderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(400, 800, 600);
    scene.add(key);
    const markerGroup = new THREE.Group();
    scene.add(markerGroup);
    const raycaster = new THREE.Raycaster();
    stateRef.current = { renderer, labelRenderer, camera, controls, scene, model: null, markerGroup, raycaster };

    const loader = new GLTFLoader();
    loader.load(glbUrl, (gltf) => {
      stateRef.current!.model = gltf.scene;
      scene.add(gltf.scene);
      fitCamera(camera, controls, gltf.scene, "iso");
    });

    let pointerDown = { x: 0, y: 0 };
    const onPointerDown = (event: PointerEvent) => {
      pointerDown = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
      if (moved > 4) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(mouse, camera);
      const markerHits = raycaster.intersectObjects(markerGroup.children, true);
      if (markerHits[0]) {
        const sectionId = markerHits[0].object.userData.sectionId as string | undefined;
        if (sectionId) onSelectRef.current(sectionId);
        return;
      }
      if (!placeRef.current || !stateRef.current?.model) return;
      const hits = raycaster.intersectObject(stateRef.current.model, true);
      const hit = hits[0];
      if (!hit) return;
      const normal = hit.face?.normal.clone() ?? new THREE.Vector3(0, 0, 1);
      if (hit.object instanceof THREE.Mesh) {
        normal.transformDirection(hit.object.matrixWorld);
      }
      onPlaceRef.current({
        x: hit.point.x,
        y: hit.point.y,
        z: hit.point.z,
        normalX: normal.x,
        normalY: normal.y,
        normalZ: normal.z,
      });
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / Math.max(mount.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      labelRenderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      clearMarkerGroup(markerGroup);
      controls.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      mount.removeChild(labelRenderer.domElement);
      stateRef.current = null;
    };
  }, [glbUrl]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    clearMarkerGroup(state.markerGroup);
    for (const marker of markers) {
      const selected = marker.sectionId === selectedSectionId;
      const geometry = new THREE.SphereGeometry(selected ? 90 : 70, 16, 16);
      const material = new THREE.MeshStandardMaterial({
        color: marker.color,
        emissive: selected ? marker.color : "#000000",
        emissiveIntensity: selected ? 0.35 : 0,
      });
      const sphere = new THREE.Mesh(geometry, material);
      sphere.position.set(marker.x, marker.y, marker.z);
      sphere.userData.sectionId = marker.sectionId;
      sphere.userData.markerId = marker.id;
      state.markerGroup.add(sphere);

      const label = document.createElement("button");
      label.type = "button";
      label.className = `layout-marker-label${selected ? " selected" : ""}`;
      label.style.borderColor = marker.color;
      label.textContent = marker.label;
      label.addEventListener("click", (event) => {
        event.stopPropagation();
        onSelectRef.current(marker.sectionId);
      });
      const labelObject = new CSS2DObject(label);
      labelObject.position.set(marker.x, marker.y, marker.z + 110);
      labelObject.userData.sectionId = marker.sectionId;
      state.markerGroup.add(labelObject);
    }
  }, [markers, selectedSectionId]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state?.model || !viewRequest) return;
    fitCamera(state.camera, state.controls, state.model, viewRequest);
  }, [viewRequest]);

  return (
    <div className="layout-canvas-wrap">
      <div ref={mountRef} className="layout-canvas" />
      <div className="layout-labels">
        {markers.map((marker) => (
          <button
            key={marker.id}
            type="button"
            className={`layout-label ${marker.sectionId === selectedSectionId ? "selected" : ""}`}
            style={{ borderColor: marker.color }}
            onClick={() => onSelectMarker(marker.sectionId)}
          >
            {marker.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function clearMarkerGroup(group: THREE.Group) {
  for (const child of [...group.children]) {
    group.remove(child);
    if (child instanceof CSS2DObject) {
      child.element.remove();
    }
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const material = child.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material.dispose();
    }
  }
}

function fitCamera(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  model: THREE.Object3D,
  view: "fit" | "iso" | "top" | "front",
) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z, 1) * 1.6;
  controls.target.copy(center);
  if (view === "top") camera.position.set(center.x, center.y, center.z + radius);
  else if (view === "front") camera.position.set(center.x, center.y - radius, center.z + radius * 0.15);
  else camera.position.set(center.x + radius, center.y - radius, center.z + radius * 0.85);
  camera.near = Math.max(radius / 200, 0.1);
  camera.far = Math.max(radius * 40, 10000);
  camera.updateProjectionMatrix();
  controls.update();
}
