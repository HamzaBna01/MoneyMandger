import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Barakah",
    short_name: "Barakah",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#101411",
    theme_color: "#4c7916",
    icons: [192, 512].map(size => ({
      src: "/barakah-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}
