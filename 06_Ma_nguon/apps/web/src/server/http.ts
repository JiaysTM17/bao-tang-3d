import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  ERROR_HTTP_STATUS,
  buildErrorEnvelope,
  type ErrorCode,
  type FieldError,
} from "@bt3d/contracts";

export function newRequestId(req?: Request): string {
  return req?.headers.get("x-request-id") || `req_${randomUUID().slice(0, 12)}`;
}

export function jsonOk<T>(data: T, requestId: string, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(
    { data, requestId },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(headers ?? {}),
      },
    },
  );
}

export function jsonErr(
  code: ErrorCode,
  message: string,
  requestId: string,
  options?: { fieldErrors?: FieldError[]; retryAfterSeconds?: number | null },
) {
  return NextResponse.json(buildErrorEnvelope(code, message, requestId, options), {
    status: ERROR_HTTP_STATUS[code],
    headers: { "Cache-Control": "no-store" },
  });
}

export function getAllowedOrigins(req: Request): string[] {
  const configured = (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  try {
    const reqOrigin = new URL(req.url).origin;
    if (!configured.includes(reqOrigin)) configured.push(reqOrigin);
  } catch {
    // ignore malformed URL
  }
  return configured;
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

export async function parseJsonSafely(req: Request): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
