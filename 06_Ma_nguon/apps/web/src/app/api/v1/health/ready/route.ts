import { NextResponse } from "next/server";
import { getMuseumStore } from "@bt3d/db";
import { newRequestId } from "@/server/http";

export async function GET(req: Request) {
  const requestId = newRequestId(req);
  try {
    const store = await getMuseumStore();
    const ready = store.state.exhibitions.length > 0 && store.state.releases.length > 0;
    if (!ready) {
      return NextResponse.json({ status: "degraded", requestId }, { status: 503 });
    }
    return NextResponse.json(
      {
        status: "ready",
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
