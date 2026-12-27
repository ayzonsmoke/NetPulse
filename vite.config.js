import { defineConfig } from "vite";

export default defineConfig(({ mode }) =>
  mode === "pages"
    ? {
        base: "./",
        build: { outDir: "docs", emptyOutDir: false },
      }
    : {},
);
