import { getBoards, whoAmI } from "@/lib/raptordle";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await whoAmI();
  const b = await getBoards(me.member);
  // Public view: names only (no ids).
  const strip = (rows: any[]) => rows.map(({ member_id, tag_ok, ...r }: any) => ({ ...r, me: me.member ? member_id === me.member.x_user_id : false }));
  return Response.json({ week: strip(b.week as any[]), season: strip(b.season as any[]), me: b.me, weekOf: b.weekOf }, { headers: { "Cache-Control": "no-store" } });
}
