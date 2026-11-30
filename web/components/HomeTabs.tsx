"use client";
import { useState } from "react";
import { track } from "./Analytics";

// One block, several views: panels are rendered on the server; this only switches which one shows.
export default function HomeTabs({ tabs, label }: { tabs: { id: string; label: string; content: React.ReactNode }[]; label: string }) {
  const [on, setOn] = useState(tabs[0]?.id);
  return (
    <div>
      <div role="tablist" aria-label={label} style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, marginBottom: 18 }}>
        {tabs.map((t) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={on === t.id} aria-controls={`panel-${t.id}`} type="button"
            onClick={() => { setOn(t.id); track("home_tab", { tab: t.id }); }}
            className="chip" style={{ cursor: "pointer", whiteSpace: "nowrap", font: "inherit", fontSize: 14.5, padding: "10px 18px", color: "var(--ink)", background: on === t.id ? "rgba(217,184,120,.16)" : "transparent", borderColor: on === t.id ? "var(--gold)" : undefined }}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={on !== t.id}>{t.content}</div>
      ))}
    </div>
  );
}
