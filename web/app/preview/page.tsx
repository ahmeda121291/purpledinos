import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import PreviewView from "@/components/PreviewView";
import { db } from "@/lib/supabase";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Game preview · Purple Dinos",
  description: "The next Raptors game, previewed from the numbers: the one stat that decides it, recent form, history since 1995, and three calls we grade ourselves on.",
  alternates: { canonical: "/preview" },
  openGraph: { images: [{ url: "/api/card/gameday", width: 1200, height: 675 }] },
};

export default async function Preview() {
  const { data } = await db.from("v_previews").select("*").order("game_date", { ascending: false }).limit(1).maybeSingle();
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="home" />
      {data ? <PreviewView pv={data} /> : (
        <main className="wrap" style={{ padding: "120px 0" }}>
          <div className="k gold" style={{ marginBottom: 12 }}>Game preview</div>
          <h1 className="h2">The next preview and the Lab&apos;s three calls go up the day before the game.</h1>
        </main>
      )}
      <Footer />
    </div>
  );
}
