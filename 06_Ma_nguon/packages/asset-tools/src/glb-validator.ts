import type { RenditionLevel } from "@bt3d/contracts";

export const ALLOWED_GLTF_EXTENSIONS = new Set([
  "EXT_meshopt_compression",
  "EXT_texture_webp",
  "KHR_texture_basisu",
  "KHR_materials_pbrMetallicRoughness",
]);

export const DENIED_GLTF_EXTENSIONS = new Set([
  "KHR_mesh_quantization",
  "KHR_materials_transmission",
]);

export const RENDITION_BYTE_BUDGETS: Record<"LOW" | "HIGH", number> = {
  LOW: 3 * 1024 * 1024,
  HIGH: 8 * 1024 * 1024,
};

export interface GlbValidationResult {
  valid: boolean;
  errors: string[];
  nodeNames: string[];
  extensionsUsed: string[];
  extensionsRequired: string[];
  bytes: number;
  meshCount: number;
  estimatedTriangles: number;
}

interface GltfJson {
  asset?: { version?: string };
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  nodes?: Array<{ name?: string }>;
  meshes?: Array<{
    name?: string;
    primitives?: Array<{ indices?: number; attributes?: Record<string, number> }>;
  }>;
  accessors?: Array<{ count?: number }>;
  buffers?: Array<{ uri?: string; byteLength?: number }>;
  images?: Array<{ uri?: string }>;
}

/**
 * Validates binary GLB 2.0 header, JSON chunk, extension allowlist/denylist,
 * zero external URIs, and rendition byte budgets (BT03 / ADR23).
 */
export function validateGlbBuffer(
  buffer: Buffer,
  targetLevel: Extract<RenditionLevel, "LOW" | "HIGH"> = "LOW",
): GlbValidationResult {
  const errors: string[] = [];
  if (buffer.length < 20) {
    return {
      valid: false,
      errors: ["GLB_TOO_SMALL"],
      nodeNames: [],
      extensionsUsed: [],
      extensionsRequired: [],
      bytes: buffer.length,
      meshCount: 0,
      estimatedTriangles: 0,
    };
  }

  const magic = buffer.readUInt32LE(0);
  const version = buffer.readUInt32LE(4);
  const totalLength = buffer.readUInt32LE(8);
  if (magic !== 0x46546c67) errors.push("INVALID_GLB_MAGIC");
  if (version !== 2) errors.push("UNSUPPORTED_GLTF_VERSION");
  if (totalLength !== buffer.length) errors.push("GLB_LENGTH_MISMATCH");

  const chunk0Length = buffer.readUInt32LE(12);
  const chunk0Type = buffer.readUInt32LE(16);
  if (chunk0Type !== 0x4e4f534a || 20 + chunk0Length > buffer.length) {
    return {
      valid: false,
      errors: [...errors, "MISSING_JSON_CHUNK"],
      nodeNames: [],
      extensionsUsed: [],
      extensionsRequired: [],
      bytes: buffer.length,
      meshCount: 0,
      estimatedTriangles: 0,
    };
  }

  let gltf: GltfJson;
  try {
    gltf = JSON.parse(buffer.subarray(20, 20 + chunk0Length).toString("utf8")) as GltfJson;
  } catch {
    return {
      valid: false,
      errors: [...errors, "INVALID_GLTF_JSON"],
      nodeNames: [],
      extensionsUsed: [],
      extensionsRequired: [],
      bytes: buffer.length,
      meshCount: 0,
      estimatedTriangles: 0,
    };
  }

  const extensionsUsed = gltf.extensionsUsed ?? [];
  const extensionsRequired = gltf.extensionsRequired ?? [];
  for (const ext of new Set([...extensionsUsed, ...extensionsRequired])) {
    if (DENIED_GLTF_EXTENSIONS.has(ext)) {
      errors.push(`DENIED_GLTF_EXTENSION:${ext}`);
    } else if (!ALLOWED_GLTF_EXTENSIONS.has(ext)) {
      errors.push(`UNAPPROVED_GLTF_EXTENSION:${ext}`);
    }
  }

  for (const buf of gltf.buffers ?? []) {
    if (buf.uri && /^(https?:|file:|\.\.)/i.test(buf.uri)) {
      errors.push(`EXTERNAL_BUFFER_URI:${buf.uri}`);
    }
  }
  for (const img of gltf.images ?? []) {
    if (img.uri && /^(https?:|file:|\.\.)/i.test(img.uri)) {
      errors.push(`EXTERNAL_IMAGE_URI:${img.uri}`);
    }
  }

  const budget = RENDITION_BYTE_BUDGETS[targetLevel];
  if (buffer.length > budget) {
    errors.push(`EXCEEDS_${targetLevel}_BYTE_BUDGET`);
  }

  const nodeNames = (gltf.nodes ?? []).map((n) => n.name).filter((n): n is string => Boolean(n));
  const accessors = gltf.accessors ?? [];
  let estimatedTriangles = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      if (typeof prim.indices === "number" && accessors[prim.indices]?.count) {
        estimatedTriangles += Math.floor((accessors[prim.indices]!.count ?? 0) / 3);
      } else if (typeof prim.attributes?.POSITION === "number") {
        const count = accessors[prim.attributes.POSITION]?.count ?? 0;
        estimatedTriangles += Math.floor(count / 3);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    nodeNames,
    extensionsUsed,
    extensionsRequired,
    bytes: buffer.length,
    meshCount: (gltf.meshes ?? []).length,
    estimatedTriangles,
  };
}
