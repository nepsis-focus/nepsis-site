import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root,
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  esbuild: { jsx: "automatic" },
  build: {
    lib: {
      entry: resolve(root, "islands/src/main.jsx"),
      name: "NepsisReactIslands",
      formats: ["iife"],
      fileName: () => "islands.js",
    },
    outDir: resolve(root, "assets/js"),
    emptyOutDir: false,
    minify: true,
  },
});
