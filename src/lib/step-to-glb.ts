import { createRequire } from "node:module";
import { meshesToGlb, type MeshInput } from "@/lib/glb";

type OcctMesh = {
  name?: string;
  color?: number[];
  attributes?: {
    position?: { array: number[] };
    normal?: { array: number[] };
  };
  index?: { array: number[] };
};

type OcctResult = {
  success: boolean;
  meshes?: OcctMesh[];
};

type OcctModule = {
  ReadStepFile: (content: Uint8Array, params: Record<string, string> | null) => OcctResult;
};

const require = createRequire(import.meta.url);

export async function convertStepToGlb(stepBytes: Uint8Array) {
  const occtimportjs = require("occt-import-js") as () => Promise<OcctModule>;
  const occt = await occtimportjs();
  const result = occt.ReadStepFile(stepBytes, { linearUnit: "millimeter" });
  if (!result.success || !result.meshes?.length) {
    throw new Error("STEP conversion produced no mesh data");
  }

  const meshes: MeshInput[] = result.meshes.map((mesh, index) => {
    const positions = mesh.attributes?.position?.array ?? [];
    const indices = mesh.index?.array ?? [];
    if (!positions.length || !indices.length) {
      throw new Error(`STEP mesh ${mesh.name ?? index} is missing triangles`);
    }
    const color = mesh.color && mesh.color.length >= 3
      ? ([mesh.color[0], mesh.color[1], mesh.color[2]] as [number, number, number])
      : undefined;
    return {
      name: mesh.name ?? `part-${index + 1}`,
      color,
      positions,
      normals: mesh.attributes?.normal?.array,
      indices,
    };
  });

  return {
    glb: meshesToGlb(meshes),
    meshCount: meshes.length,
    units: "mm",
  };
}
