export type StorageMode = "local" | "postgres";

export function getStorageMode(): StorageMode {
  return process.env.BT3D_STORAGE_MODE === "postgres" ? "postgres" : "local";
}

export function getDatabaseConfigSummary(): {
  storageMode: StorageMode;
  hasDatabaseUrl: boolean;
  hasRedisUrl: boolean;
} {
  return {
    storageMode: getStorageMode(),
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
    hasRedisUrl: Boolean(process.env.REDIS_URL?.trim()),
  };
}

/**
 * Checks optional PostgreSQL connectivity when BT3D_STORAGE_MODE=postgres.
 * Uses dynamic import so local-mode tests and dev run cleanly without generated Prisma binary.
 */
export async function checkPostgresReadiness(): Promise<{
  ok: boolean;
  mode: StorageMode;
  detail: string;
}> {
  const mode = getStorageMode();
  if (mode === "local") {
    return { ok: true, mode, detail: "local-json-store" };
  }
  if (!process.env.DATABASE_URL?.trim()) {
    return { ok: false, mode, detail: "MISSING_DATABASE_URL" };
  }
  try {
    const modName = "@prisma/client";
    const prismaPkg = (await import(modName)) as {
      PrismaClient?: new () => {
        $queryRawUnsafe: (sql: string) => Promise<unknown>;
        $disconnect: () => Promise<void>;
      };
    };
    if (!prismaPkg.PrismaClient) {
      return { ok: false, mode, detail: "PRISMA_CLIENT_NOT_GENERATED" };
    }
    const client = new prismaPkg.PrismaClient();
    try {
      await client.$queryRawUnsafe("SELECT 1");
      return { ok: true, mode, detail: "postgres-connected" };
    } finally {
      await client.$disconnect();
    }
  } catch (err) {
    return {
      ok: false,
      mode,
      detail: err instanceof Error ? err.message : "POSTGRES_CHECK_FAILED",
    };
  }
}
