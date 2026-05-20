import { loadScan } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scan = await loadScan(id);
  if (!scan) {
    return Response.json({ error: "Scan not found" }, { status: 404 });
  }
  return Response.json({ scan });
}
