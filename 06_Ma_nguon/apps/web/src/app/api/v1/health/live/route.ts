import { NextResponse } from "next/server";
import { newRequestId } from "@/server/http";

export async function GET(req: Request) {
  return NextResponse.json(
    { status: "ok", service: "bt3d-web", requestId: newRequestId(req) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
