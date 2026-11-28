import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/Chrome";
import PreviewView from "@/components/PreviewView";
import { db } from "@/lib/supabase";

export const revalidate = 300;

async function load(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const { data } = await db.from("v_previews").select("*").eq("game_date", date).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }): Promise<Metadata> {
  const pv = await load((await params).date);
  if (!pv) return { title: "Game preview · Purple Dinos" };
  return { title: `Raptors ${pv.is_home ? "vs" : "at"} ${pv.opponent} preview · Purple Dinos`, description: pv.content?.dek ?? pv.content?.headline, alternates: { canonical: `/preview/${pv.game_date}` } };
}

export default async function PreviewDate({ params }: { params: Promise<{ date: string }> }) {
  const pv = await load((await params).date);
  if (!pv) notFound();
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="home" />
      <PreviewView pv={pv} />
      <Footer />
    </div>
  );
}
