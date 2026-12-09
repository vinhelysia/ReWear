import { defineConfig } from "vite";

export default defineConfig({
  base: "/static/ui/",
  build: {
    outDir: "assets/ui",
    manifest: "manifest.json",
    rollupOptions: { input: "frontend/main.jsx" }
  }
});
