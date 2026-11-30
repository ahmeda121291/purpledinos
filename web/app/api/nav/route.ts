import { getNavStatus } from "@/lib/navStatus";

export const dynamic = "force-dynamic";

// Menu status (chip + live previews). Cached at the edge for 30 s.
export async function GET() {
  const s = await getNavStatus().catch(() => null);
  return Response.json(s ?? { chip: { kind: "none", label: "", href: "/" } }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
}
