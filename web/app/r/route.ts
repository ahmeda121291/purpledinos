// purpledinos.ca/r: the short link in shared Raptordle results. Tags the visit so shares are counted.
export function GET(req: Request) {
  const u = new URL("/raptordle", req.url);
  const from = new URL(req.url).searchParams;
  u.searchParams.set("utm_source", from.get("s") ?? "share");
  u.searchParams.set("utm_medium", "raptordle");
  u.searchParams.set("utm_campaign", "grid");
  return Response.redirect(u, 307);
}
