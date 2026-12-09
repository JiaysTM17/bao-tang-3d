import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_LOCAL_STORAGE_DIR = fileURLToPath(
  new URL("../../../.local-data/storage", import.meta.url),
);

export function resolveLocalStorageRoot(): string {
  return process.env.BT3D_LOCAL_STORAGE_DIR
    ? path.resolve(process.env.BT3D_LOCAL_STORAGE_DIR)
    : DEFAULT_LOCAL_STORAGE_DIR;
}

function safeResolveAssetPath(immutableKey: string): string {
  const root = path.resolve(resolveLocalStorageRoot());
  const normalizedKey = immutableKey.replace(/\\/g, "/").replace(/^\/+/, "");
  const fullPath = path.resolve(root, normalizedKey);
  if (!fullPath.startsWith(root + path.sep) && fullPath !== root) {
    throw new Error(`Invalid storage key outside storage root: ${immutableKey}`);
  }
  return fullPath;
}

export async function saveLocalAssetBuffer(
  immutableKey: string,
  buffer: Buffer,
): Promise<{ path: string; bytes: number }> {
  const target = safeResolveAssetPath(immutableKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer);
  return { path: target, bytes: buffer.length };
}

export async function readLocalAssetBuffer(immutableKey: string): Promise<Buffer | null> {
  try {
    const target = safeResolveAssetPath(immutableKey);
    const info = await stat(target);
    if (!info.isFile()) return null;
    return await readFile(target);
  } catch {
    return null;
  }
}
