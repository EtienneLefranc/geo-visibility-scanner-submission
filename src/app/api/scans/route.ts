import { listRecentScans } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const scans = await listRecentScans(12);
  return Response.json({ scans });
}
