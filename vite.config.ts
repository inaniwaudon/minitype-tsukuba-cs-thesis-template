import minitype from "@minitype/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    minitype({
      entry: "src/templates/index.ts",
      watchExtensions: [
        "mdx",
        "bib",
        "pdf",
        "png",
        "jpg",
        "jpeg",
        "svg",
        "ts",
        "tsx",
      ],
    }),
  ],
});
