import { getMuseumStore } from "@bt3d/db";
import { jsonErr, newRequestId } from "@/server/http";
import { resolveVisitorSession } from "@/server/visitor-auth";

/**
 * A47 GET /api/v1/ai/requests/{id}/events
 * Supports Last-Event-ID replay directly from persisted DB/store without re-invoking AI provider (BT04 [S31]).
 */
export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId(req);
  const { id } = await context.params;
  const store = await getMuseumStore();
  const session = resolveVisitorSession(req, store);
  if (!session) return jsonErr("UNAUTHORIZED", "Yêu cầu phiên khách hợp lệ", requestId);

  const aiReq = store.state.aiRequests.find(
    (r) => r.id === id && r.visitorSessionId === session.id,
  );
  if (!aiReq) return jsonErr("NOT_FOUND", "Không tìm thấy yêu cầu AI", requestId);

  const lastEventId = Number(req.headers.get("last-event-id") ?? "0") || 0;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const pendingEvents = aiReq.events.filter((ev) => ev.eventId > lastEventId);
      for (const ev of pendingEvents) {
        const isTerminal =
          ev.state === "COMPLETED" || ev.state === "REFUSED" || ev.state === "CANCELLED";
        const payload = JSON.stringify({
          eventId: ev.eventId,
          requestId: aiReq.id,
          state: ev.state,
          result: isTerminal
            ? {
                requestId: aiReq.id,
                state: aiReq.state,
                contextEcho: aiReq.context,
                answerBlocks: aiReq.answerBlocks,
                citations: aiReq.citations,
                suggestedHotspotIds: aiReq.suggestedHotspotIds,
                refusalReason: aiReq.refusalReason,
                nextActions: aiReq.nextActions,
                topCosineScore: aiReq.topCosineScore,
              }
            : null,
        });
        controller.enqueue(encoder.encode(`id: ${ev.eventId}\nevent: ai_state\ndata: ${payload}\n\n`));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
    },
  });
}
