import { getMuseumStore } from "@bt3d/db";
import { WORKER_LIMITS, processAiRequestJob } from "./jobs.js";

export async function runWorkerTick(): Promise<number> {
  const store = await getMuseumStore();
  const queued = store.state.aiRequests
    .filter((r) => r.state === "QUEUED")
    .slice(0, WORKER_LIMITS.GLOBAL_AI_CONCURRENCY);

  await Promise.all(queued.map((req) => processAiRequestJob(store, req.id)));
  return queued.length;
}

async function main() {
  console.log(
    JSON.stringify({
      worker: "bt3d-worker",
      status: "started",
      limits: WORKER_LIMITS,
    }),
  );
  setInterval(() => {
    runWorkerTick().catch((err) => console.error("Worker tick error:", err));
  }, WORKER_LIMITS.POLL_INTERVAL_MS);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("main.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
