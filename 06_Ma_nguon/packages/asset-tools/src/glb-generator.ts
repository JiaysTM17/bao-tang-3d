/**
 * Procedural binary GLB 2.0 generator creating valid, multi-node Three.js-ready
 * museum artifacts with exact named nodes matching HotspotSet nodePaths.
 */

export interface BoxPartSpec {
  nodeName: string;
  size: [number, number, number];
  offset: [number, number, number];
  color: [number, number, number, number];
  metallic: number;
  roughness: number;
}

const EXHIBIT_GEOMETRIES: Record<string, BoxPartSpec[]> = {
  HV01: [
    // Dong Son Bronze Drum: broad tympanum + waist + base ring
    { nodeName: "Mesh_Tympanum", size: [0.96, 0.14, 0.96], offset: [0, 0.68, 0], color: [0.58, 0.43, 0.22, 1], metallic: 0.78, roughness: 0.36 },
    { nodeName: "Mesh_Waist", size: [0.68, 0.44, 0.68], offset: [0, 0.39, 0], color: [0.46, 0.34, 0.18, 1], metallic: 0.72, roughness: 0.42 },
    { nodeName: "Mesh_Base", size: [0.84, 0.18, 0.84], offset: [0, 0.09, 0], color: [0.41, 0.3, 0.16, 1], metallic: 0.7, roughness: 0.45 },
  ],
  HV02: [
    // Ly-Tran Celadon Vase
    { nodeName: "Mesh_Rim", size: [0.34, 0.18, 0.34], offset: [0, 0.82, 0], color: [0.56, 0.74, 0.64, 1], metallic: 0.12, roughness: 0.22 },
    { nodeName: "Mesh_VesselBody", size: [0.56, 0.56, 0.56], offset: [0, 0.45, 0], color: [0.52, 0.7, 0.6, 1], metallic: 0.12, roughness: 0.24 },
    { nodeName: "Mesh_Foot", size: [0.32, 0.16, 0.32], offset: [0, 0.08, 0], color: [0.76, 0.72, 0.64, 1], metallic: 0.05, roughness: 0.7 },
  ],
  HV05: [
    // Brown-glazed Lotus Jar
    { nodeName: "Mesh_LotusBand", size: [0.52, 0.22, 0.52], offset: [0, 0.62, 0], color: [0.42, 0.23, 0.14, 1], metallic: 0.1, roughness: 0.32 },
    { nodeName: "Mesh_Body", size: [0.6, 0.5, 0.6], offset: [0, 0.26, 0], color: [0.88, 0.84, 0.75, 1], metallic: 0.08, roughness: 0.3 },
  ],
  HV06: [
    // Carved Wooden Relief Panel
    { nodeName: "Mesh_ReliefFront", size: [1.05, 0.42, 0.14], offset: [0, 0.45, 0.09], color: [0.52, 0.3, 0.16, 1], metallic: 0.05, roughness: 0.58 },
    { nodeName: "Mesh_ReliefBack", size: [1.18, 0.56, 0.1], offset: [0, 0.45, -0.04], color: [0.34, 0.19, 0.1, 1], metallic: 0.04, roughness: 0.68 },
  ],
  HV09: [
    // Static Ao Ngu Than Tunic on Stand
    { nodeName: "Mesh_Collar", size: [0.24, 0.12, 0.24], offset: [0, 0.88, 0], color: [0.22, 0.34, 0.52, 1], metallic: 0.02, roughness: 0.72 },
    { nodeName: "Mesh_Panels", size: [0.52, 0.76, 0.28], offset: [0, 0.45, 0], color: [0.18, 0.29, 0.46, 1], metallic: 0.02, roughness: 0.74 },
  ],
  HV10: [
    // Dan Bau Monochord
    { nodeName: "Mesh_Soundbox", size: [1.1, 0.18, 0.22], offset: [0, 0.2, 0], color: [0.46, 0.26, 0.14, 1], metallic: 0.08, roughness: 0.42 },
    { nodeName: "Mesh_Rod", size: [0.06, 0.52, 0.06], offset: [-0.46, 0.48, 0], color: [0.82, 0.72, 0.46, 1], metallic: 0.15, roughness: 0.38 },
  ],
};

function createBoxMeshData(size: [number, number, number], offset: [number, number, number]) {
  const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const [ox, oy, oz] = offset;
  // 24 vertices (4 per face) with explicit normals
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
  let min: [number, number, number] = [Infinity, Infinity, Infinity];
  let max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

  faces.forEach((face, fIdx) => {
    const base = fIdx * 4;
    for (const [vx, vy, vz] of face.v) {
      const px = vx + ox;
      const py = vy + oy;
      const pz = vz + oz;
      positions.push(px, py, pz);
      normals.push(face.n[0], face.n[1], face.n[2]);
      min = [Math.min(min[0], px), Math.min(min[1], py), Math.min(min[2], pz)];
      max = [Math.max(max[0], px), Math.max(max[1], py), Math.max(max[2], pz)];
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });

  return { positions, normals, indices, min, max };
}

export function generateExhibitGlb(stableCode: string): Buffer {
  const parts = EXHIBIT_GEOMETRIES[stableCode] ?? EXHIBIT_GEOMETRIES.HV01!;

  const binChunks: Buffer[] = [];
  let byteOffset = 0;
  const bufferViews: unknown[] = [];
  const accessors: unknown[] = [];
  const materials: unknown[] = [];
  const meshes: unknown[] = [];
  const nodes: unknown[] = [];

  parts.forEach((part, idx) => {
    const geo = createBoxMeshData(part.size, part.offset);
    const posBuf = Buffer.from(new Float32Array(geo.positions).buffer);
    const normBuf = Buffer.from(new Float32Array(geo.normals).buffer);
    const idxBuf = Buffer.from(new Uint16Array(geo.indices).buffer);

    const posViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: posBuf.length, target: 34962 });
    byteOffset += posBuf.length;
    binChunks.push(posBuf);

    const normViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: normBuf.length, target: 34962 });
    byteOffset += normBuf.length;
    binChunks.push(normBuf);

    const idxViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: idxBuf.length, target: 34963 });
    byteOffset += idxBuf.length;
    binChunks.push(idxBuf);

    // Pad BIN alignment to 4 bytes
    const pad = (4 - (byteOffset % 4)) % 4;
    if (pad > 0) {
      binChunks.push(Buffer.alloc(pad));
      byteOffset += pad;
    }

    const posAccIdx = accessors.length;
    accessors.push({
      bufferView: posViewIdx,
      componentType: 5126,
      count: 24,
      type: "VEC3",
      min: geo.min,
      max: geo.max,
    });

    const normAccIdx = accessors.length;
    accessors.push({
      bufferView: normViewIdx,
      componentType: 5126,
      count: 24,
      type: "VEC3",
    });

    const idxAccIdx = accessors.length;
    accessors.push({
      bufferView: idxViewIdx,
      componentType: 5123,
      count: geo.indices.length,
      type: "SCALAR",
    });

    materials.push({
      name: `Mat_${part.nodeName}`,
      pbrMetallicRoughness: {
        baseColorFactor: part.color,
        metallicFactor: part.metallic,
        roughnessFactor: part.roughness,
      },
    });

    meshes.push({
      name: part.nodeName,
      primitives: [
        {
          attributes: { POSITION: posAccIdx, NORMAL: normAccIdx },
          indices: idxAccIdx,
          material: idx,
        },
      ],
    });

    nodes.push({ name: part.nodeName, mesh: idx });
  });

  const gltfJson = {
    asset: { version: "2.0", generator: "BaoTang3D-AssetTools/1.0" },
    scene: 0,
    scenes: [{ name: stableCode, nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: byteOffset }],
  };

  const jsonRaw = Buffer.from(JSON.stringify(gltfJson), "utf8");
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunkData = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);
  const binChunkData = Buffer.concat(binChunks);

  const totalLength = 12 + 8 + jsonChunkData.length + 8 + binChunkData.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunkData.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunkData.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonChunkData, binHeader, binChunkData]);
}
