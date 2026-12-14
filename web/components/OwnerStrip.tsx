"use client";
// Ahmed's personal X: a follow link plus his latest Raptors posts. Linked and read only.
// Sits under the Purple Dinos dock in the footer; falls back to the follow line alone.
import { useEffect, useState } from "react";
import { OWNER } from "@/lib/socials";
import { Glyph } from "./SocialDock";
import { track } from "./Analytics";

type P = { id: string; text: string; at: string };

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export default function OwnerStrip({ where = "footer" }: { where?: string }) {
  const [posts, setPosts] = useState<P[]>([]);
  useEffect(() => {
    let stop = false;
    fetch("/api/owner").then((r) => (r.ok ? r.json() : { posts: [] })).then((j) => { if (!stop) setPosts(j?.posts ?? []); }).catch(() => {});
    return () => { stop = true; };
  }, []);
  const handle = OWNER.handle.slice(1);
  return (
    <section className="ostrip" aria-label={`${OWNER.name} on X`}>
      <div className="ostrip-head">
        <span className="ostrip-who">
          <span className="k muted">The person behind it</span>
          <span className="ostrip-name">{OWNER.name} posts his Raptors takes as <b>{OWNER.handle}</b></span>
        </span>
        <a className="btn btn-o ostrip-follow" href={`https://x.com/intent/follow?screen_name=${handle}`} target="_blank" rel="noopener"
          onClick={() => track("social_out", { to: "owner_x", where })}>
          <Glyph k="x" /> Follow {OWNER.handle}
        </a>
      </div>
      {posts.length ? (
        <div className="ostrip-row">
          {posts.map((p) => (
            <a key={p.id} className="ostrip-post" href={`${OWNER.url}/status/${p.id}`} target="_blank" rel="noopener"
              onClick={() => track("social_out", { to: "owner_post", where })}>
              <span className="ostrip-text">{p.text}</span>
              <span className="mono muted ostrip-ago">{ago(p.at)} · on X ↗</span>
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}
