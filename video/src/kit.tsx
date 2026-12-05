// Shared look for the videos: same colours, fonts and logo as the image cards (web/lib/cardkit.tsx).
import React from "react";
import { AbsoluteFill, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const GOLD = "#D9B878", INK = "#F3EEE6", MUTED = "#A8A29A", SOFT = "#CFC9BF", LILAC = "#B9A4F0", PURPLE = "#6B3FD4";
export const GREEN = "#7DD3A0", RED = "#F08A8A", BG = "#0A090C";
export const MONO = "JetBrains Mono", SERIF = "Instrument Serif", SANS = "Bricolage";

// Instagram and Facebook draw their own buttons over the top ~220px and bottom ~330px of a Reel.
export const SAFE = { top: 230, bottom: 340, side: 72 };

let fontsLoaded: Promise<void> | null = null;
function loadFonts() {
  if (!fontsLoaded) {
    const faces: [string, string, string, string][] = [
      [SANS, "bricolage-grotesque-latin-400-normal.woff", "400", "normal"],
      [SANS, "bricolage-grotesque-latin-600-normal.woff", "600", "normal"],
      [SANS, "bricolage-grotesque-latin-800-normal.woff", "800", "normal"],
      [SERIF, "instrument-serif-latin-400-italic.woff", "400", "italic"],
      [MONO, "jetbrains-mono-latin-500-normal.woff", "500", "normal"],
    ];
    fontsLoaded = Promise.all(faces.map(async ([fam, file, weight, style]) => {
      const f = new FontFace(fam, `url(${staticFile(`fonts/${file}`)})`, { weight, style });
      await f.load();
      document.fonts.add(f);
    })).then(() => undefined);
  }
  return fontsLoaded;
}
export function useFonts() {
  const [handle] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => { loadFonts().then(() => continueRender(handle)); }, [handle]);
}

export const Logo = ({ size = 52 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9A72F5" /><stop offset=".5" stopColor="#6B3FD4" /><stop offset="1" stopColor="#2E1470" /></linearGradient>
      <clipPath id="c"><circle cx="200" cy="200" r="174" /></clipPath>
    </defs>
    <circle cx="200" cy="200" r="174" fill="#15121C" />
    <g clipPath="url(#c)" fill="url(#g)">
      <path d="M96,400 C92,330 92,240 132,172 C150,136 196,108 244,108 C286,108 322,132 344,170 C354,188 350,208 332,210 C296,214 262,212 236,202 C262,224 294,238 320,238 C333,239 333,257 319,261 C288,270 258,270 240,280 C236,310 240,360 252,400 Z" />
      <path d="M180,124 C140,104 108,100 80,108 C104,120 122,138 132,170 Z" />
      <path d="M134,168 C110,156 88,154 64,162 C86,172 100,190 110,216 Z" />
      <path d="M112,214 C92,208 76,210 58,220 C78,226 90,242 100,262 Z" />
    </g>
    <path d="M246,146 L292,163 C272,172 254,166 246,146 Z" fill={GOLD} />
    <circle cx="200" cy="200" r="182" fill="none" stroke={GOLD} strokeWidth="10" />
  </svg>
);

export const K = ({ children, color = GOLD, size = 24, style = {} }: any) => (
  <div style={{ fontFamily: MONO, fontSize: size, letterSpacing: 3, textTransform: "uppercase", color, ...style }}>{children}</div>
);

// Eased 0..1 for an element that enters at frame `at`.
export function useIn(at: number, damping = 16) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - at, fps, config: { damping, mass: 0.7 } });
}
export const fadeUp = (p: number, dist = 40): React.CSSProperties => ({ opacity: p, transform: `translateY(${(1 - p) * dist}px)` });

// Background, header and footer for every Reel.
export function Frame({ label, children, foot = "purpledinos.ca" }: { label: string; children: React.ReactNode; foot?: string }) {
  useFonts();
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const drift = interpolate(frame, [0, durationInFrames], [0, 60]);
  const head = useIn(0, 20);
  return (
    <AbsoluteFill style={{ background: BG, color: INK, fontFamily: SANS, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: -360 + drift, top: -420, width: 1200, height: 1200, borderRadius: 600, background: "radial-gradient(circle, rgba(107,63,212,.55), rgba(107,63,212,0) 65%)" }} />
      <div style={{ position: "absolute", right: -360 + drift, bottom: -480, width: 1100, height: 1100, borderRadius: 550, background: "radial-gradient(circle, rgba(217,184,120,.18), rgba(217,184,120,0) 65%)" }} />
      <div style={{ position: "absolute", inset: 0, padding: `${SAFE.top}px ${SAFE.side}px ${SAFE.bottom}px`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", ...fadeUp(head, -20) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Logo size={68} />
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontWeight: 800, fontSize: 38, letterSpacing: -1, color: "#A88BF8" }}>PURPLE</span>
              <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 46, color: GOLD }}>Dinos</span>
            </div>
          </div>
          <div style={{ padding: "12px 24px", borderRadius: 999, border: "1.5px solid rgba(217,184,120,.55)", background: "rgba(10,9,12,.55)" }}><K size={20}>{label}</K></div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", position: "relative" }}>{children}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1.5px solid rgba(217,184,120,.35)", paddingTop: 22 }}>
          <K size={22}>{foot}</K>
          <K size={20} color={SOFT} style={{ letterSpacing: 2 }}>Raptors, by the numbers</K>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export const Box = ({ children, gold = false, style = {} }: any) => (
  <div style={{ display: "flex", flexDirection: "column", padding: "26px 30px", borderRadius: 26, border: gold ? "1.5px solid rgba(217,184,120,.5)" : "1.5px solid rgba(243,238,230,.14)", background: gold ? "rgba(217,184,120,.07)" : "rgba(30,26,40,.78)", ...style }}>{children}</div>
);
export const gradeColor = (g: string) => (/^A/.test(g) ? GREEN : /^B/.test(g) ? GOLD : /^C/.test(g) ? SOFT : RED);
