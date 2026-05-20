import { z } from "zod";
import { runScan } from "@/lib/pipeline/run";
import type { ScanEvent } from "@/lib/types";

const InputSchema = z.object({
  brand: z.string().min(1).max(120),
  website: z.string().min(3).max(200),
  competitors: z.array(z.string()).optional(),
});

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  let parsed: z.infer<typeof InputSchema>;
  try {
    const body = await req.json();
    parsed = InputSchema.parse(body);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Invalid input" },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const safeClose = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {}
      };
      const emit = (event: ScanEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          closed = true;
        }
      };
      req.signal.addEventListener("abort", () => {
        closed = true;
      });
      runScan(parsed, emit)
        .catch((err) => {
          emit({
            type: "error",
            message: err instanceof Error ? err.message : String(err),
          });
        })
        .finally(safeClose);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
