import { notFound, permanentRedirect } from "next/navigation";
import { getLatestGrades } from "@/lib/cards";
import { gameHref } from "@/lib/gameHref";

// Each game's grades now live on its game page (box score + grades + recap in one place).
// Old links (X posts, emails, stand-in E… ids) land on the grading section there.
export const revalidate = 300;

export default async function GradesGame({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const g = await getLatestGrades(gameId);
  if (!g) notFound();
  permanentRedirect(`${gameHref(g.game)}#grade`);
}
