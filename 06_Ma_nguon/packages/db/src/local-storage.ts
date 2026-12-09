import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Finds the monorepo root (`06_Ma_nguon`) so Next.js web, Node worker, and CLI seed
 * always share the exact same `.local-data` folder regardless of `process.cwd()`.
 */
export function findMonorepoRoot(startDir: string = process.cwd()): string {
  let current = path.resolve(startDir);
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(path.join(current, "pnpm-workspace.yaml"))) {
      return current;
    }
    const nested = path.join(current, "06_Ma_nguon");
    if (existsSync(path.join(nested, "pnpm-workspace.yaml"))) {
      return nested;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir);
}

export function resolveLocalStorageRoot(): string {
  if (process.env.BT3D_LOCAL_STORAGE_DIR) {
    return path.resolve(process.env.BT3D_LOCAL_STORAGE_DIR);
  }
  return path.join(findMonorepoRoot(), ".local-data", "storage");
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
