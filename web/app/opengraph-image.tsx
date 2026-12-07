import { ImageResponse } from "next/og";
import { DefaultCard, fonts, W, H } from "@/lib/cardkit";

export const size = { width: W, height: H };
export const contentType = "image/png";
export const alt = "Purple Dinos: Raptors basketball from the 6ix";

// The default share card for any page that doesn't have its own.
export default async function OG() {
  return new ImageResponse(<DefaultCard />, { ...size, fonts: await fonts() });
}
