import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Purple Dinos",
    short_name: "Purple Dinos",
    description: "Toronto Raptors numbers, grades, previews and history since 1995. Made in the 6ix.",
    start_url: "/",
    display: "standalone",
    background_color: "#0A090C",
    theme_color: "#0A090C",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
