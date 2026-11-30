import { admin, tokenOk } from "@/lib/ingest";
import { testInGame } from "@/lib/ingame";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Ops: ?token=…&event=401910057&date=20261129 renders the halftime and end-of-3rd cards for a past game.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const u = new URL(req.url);
  return Response.json(await testInGame(db, u.origin, u.searchParams.get("event") ?? "", u.searchParams.get("date") ?? ""));
}
