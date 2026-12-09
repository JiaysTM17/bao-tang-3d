/**
 * Lazy PrismaClient wrapper for `BT3D_STORAGE_MODE=postgres`.
 * Falls back cleanly in local JSON mode when PostgreSQL is offline or Prisma isn't generated.
 */
export type StorageMode = "local" | "postgres";

export async function checkPostgresReadiness(): Promise<{
  ok: boolean;
  mode: StorageMode;
  detail: string;
}> {
  const mode: StorageMode = process.env.BT3D_STORAGE_MODE === "postgres" ? "postgres" : "local";
  if (mode === "local") {
    return { ok: true, mode, detail: "local-json-store" };
  }
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) {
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
      return {
        ok: false,
        mode,
        detail: "PrismaClient chưa được generate (chạy pnpm db:generate)",
      };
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
      detail: err instanceof Error ? err.message : "Postgres connection error",
    };
  }
}
