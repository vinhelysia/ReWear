import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [tailwind(), VitePWA({
    registerType: "prompt",
    manifest: {
      name: "ReWear · Trao trang phục theo nhu cầu", short_name: "ReWear", lang: "vi",
      theme_color: "#234B3B", background_color: "#F7F6EF", start_url: "/", display: "standalone",
      icons: [192,512].map(size => ({ src: `/rewear-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
    },
    workbox: {
      clientsClaim: true, cleanupOutdatedCaches: true,
      globPatterns: ["**/*.{html,css,js,woff2,png,jpg,webmanifest}"],
      navigateFallbackAllowlist: [/^\/$/, /^\/(about|how-it-works|community-needs|login|register|activities|donor|receiver|organization|notifications|profile|settings|privacy|terms|forgot-password|reset-password|403|404|design-system)(\/|$)/],
    },
  })],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
