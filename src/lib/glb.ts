export type MeshInput = {
  name?: string;
  color?: [number, number, number];
  positions: number[];
  normals?: number[];
  indices: number[];
};

function pad4(length: number) {
  return (length + 3) & ~3;
}

function bounds(positions: number[]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      const value = positions[i + axis] ?? 0;
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return { min, max };
}

export function meshesToGlb(meshes: MeshInput[]) {
  if (!meshes.length) throw new Error("No meshes to write");

  const chunks: Buffer[] = [];
  const bufferViews: Array<Record<string, number>> = [];
  const accessors: Array<Record<string, unknown>> = [];
  const primitives: Array<Record<string, unknown>> = [];
  const materials: Array<Record<string, unknown>> = [];
  let byteOffset = 0;

  const pushView = (buffer: Buffer, target: number) => {
    const padded = Buffer.alloc(pad4(buffer.length));
    buffer.copy(padded);
    chunks.push(padded);
    const view = { buffer: 0, byteOffset, byteLength: buffer.length, target };
    bufferViews.push(view);
    byteOffset += padded.length;
    return bufferViews.length - 1;
  };

  meshes.forEach((mesh, meshIndex) => {
    const positions = Float32Array.from(mesh.positions);
    const normals =
      mesh.normals && mesh.normals.length === mesh.positions.length
        ? Float32Array.from(mesh.normals)
        : null;
    const indices = Uint32Array.from(mesh.indices);
    const positionView = pushView(Buffer.from(positions.buffer), 34962);
    const { min, max } = bounds(mesh.positions);
    const positionAccessor = accessors.length;
    accessors.push({
      bufferView: positionView,
      componentType: 5126,
      count: positions.length / 3,
      type: "VEC3",
      min,
      max,
    });

    let normalAccessor: number | undefined;
    if (normals) {
      const normalView = pushView(Buffer.from(normals.buffer), 34962);
      normalAccessor = accessors.length;
      accessors.push({
        bufferView: normalView,
        componentType: 5126,
        count: normals.length / 3,
        type: "VEC3",
      });
    }

    const indexView = pushView(Buffer.from(indices.buffer), 34963);
    const indexAccessor = accessors.length;
    accessors.push({
      bufferView: indexView,
      componentType: 5125,
      count: indices.length,
      type: "SCALAR",
    });

    const color = mesh.color ?? [0.72, 0.74, 0.76];
    materials.push({
      name: mesh.name ?? `mesh-${meshIndex}`,
      pbrMetallicRoughness: {
        baseColorFactor: [color[0], color[1], color[2], 1],
        metallicFactor: 0.1,
        roughnessFactor: 0.7,
      },
    });

    primitives.push({
      attributes: {
        POSITION: positionAccessor,
        ...(normalAccessor != null ? { NORMAL: normalAccessor } : {}),
      },
      indices: indexAccessor,
      material: meshIndex,
    });
  });

  const bin = Buffer.concat(chunks);
  const json = {
    asset: { version: "2.0", generator: "QuoteIO" },
    scene: 0,
    scenes: [{ nodes: meshes.map((_, index) => index) }],
    nodes: meshes.map((mesh, index) => ({ name: mesh.name ?? `mesh-${index}`, mesh: index })),
    meshes: primitives.map((primitive, index) => ({
      name: meshes[index]?.name ?? `mesh-${index}`,
      primitives: [primitive],
    })),
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: bin.length }],
  };

  const jsonBuffer = Buffer.from(JSON.stringify(json));
  const jsonPadded = Buffer.alloc(pad4(jsonBuffer.length), 0x20);
  jsonBuffer.copy(jsonPadded);
  const binPadded = Buffer.alloc(pad4(bin.length));
  bin.copy(binPadded);

  const total = 12 + 8 + jsonPadded.length + 8 + binPadded.length;
  const glb = Buffer.alloc(total);
  glb.writeUInt32LE(0x46546c67, 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(total, 8);
  glb.writeUInt32LE(jsonPadded.length, 12);
  glb.writeUInt32LE(0x4e4f534a, 16);
  jsonPadded.copy(glb, 20);
  const binHeader = 20 + jsonPadded.length;
  glb.writeUInt32LE(binPadded.length, binHeader);
  glb.writeUInt32LE(0x004e4942, binHeader + 4);
  binPadded.copy(glb, binHeader + 8);
  return glb;
}

export function boxMesh(
  name: string,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  color: [number, number, number],
): MeshInput {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const faces: Array<{ n: [number, number, number]; v: Array<[number, number, number]> }> = [
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  faces.forEach((face, faceIndex) => {
    face.v.forEach(([x, y, z]) => {
      positions.push(cx + x, cy + y, cz + z);
      normals.push(...face.n);
    });
    const base = faceIndex * 4;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { name, color, positions, normals, indices };
}
