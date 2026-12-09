import { NextResponse } from "next/server";
import { checkPostgresReadiness, getMuseumStore } from "@bt3d/db";
import { newRequestId } from "@/server/http";

export async function GET(req: Request) {
  const requestId = newRequestId(req);
  try {
    const [store, dbCheck] = await Promise.all([getMuseumStore(), checkPostgresReadiness()]);
    const ready = store.state.exhibitions.length > 0 && store.state.releases.length > 0 && dbCheck.ok;
    if (!ready) {
      return NextResponse.json(
        { status: "degraded", storageMode: dbCheck.mode, detail: dbCheck.detail, requestId },
        { status: 503 },
      );
    }
    return NextResponse.json(
      {
        status: "ready",
        storageMode: dbCheck.mode,
        exhibitions: store.state.exhibitions.length,
        artifacts: store.state.artifacts.length,
        requestId,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ status: "unavailable", requestId }, { status: 503 });
  }
}
