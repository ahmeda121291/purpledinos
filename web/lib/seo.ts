// Per-page link previews. Without these a page shares as the generic "Purple Dinos" card.
export function sharePreview(title: string, description: string, image = "/opengraph-image") {
  return {
    openGraph: { title, description, siteName: "Purple Dinos", locale: "en_CA", type: "website" as const, images: [{ url: image, width: 1200, height: 675 }] },
    twitter: { card: "summary_large_image" as const, site: "@PurpleDinosTO", title, description, images: [image] },
  };
}
