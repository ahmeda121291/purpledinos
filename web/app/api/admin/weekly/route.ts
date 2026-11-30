import { admin, tokenOk } from "@/lib/ingest";
import { buildIssue, render } from "@/lib/weekly";

export const dynamic = "force-dynamic";

// Ops preview of this week's email: ?token=… (JSON) or ?token=…&html=1 (rendered).
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const issue = await buildIssue(db);
  if (new URL(req.url).searchParams.get("html")) return new Response(render(issue, "https://www.purpledinos.ca/email").html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  return Response.json(issue);
}
