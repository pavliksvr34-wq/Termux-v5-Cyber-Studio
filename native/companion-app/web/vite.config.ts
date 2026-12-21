import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const webRoot = path.dirname(fileURLToPath(import.meta.url));
const androidAssets = path.resolve(webRoot, "../app/src/main/assets/cyberstudio");

export default defineConfig({
  root: webRoot,
  base: "./",
  plugins: [react(), viteSingleFile()],
  build: {
    outDir: androidAssets,
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    sourcemap: false,
  },
});
