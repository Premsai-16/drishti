import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  envDir: "..",
  build: { outDir: "../dist", emptyOutDir: true },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globIgnores: ["vision/**"],
        runtimeCaching: [
          {
            urlPattern: /\/vision\//,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "drishti-vision-v1" },
          },
        ],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
      manifest: {
        name: "Drishti AI",
        short_name: "Drishti",
        description: "Assistive vision companion for the visually impaired",
        start_url: "/",
        display: "standalone",
        background_color: "#f4f6f0",
        theme_color: "#164e38",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/icons/icon-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      "/api": process.env.DRISHTI_BACKEND_URL || "http://127.0.0.1:3000",
    },
    port: 5173,
    host: true,
    hmr: true,
  },
  define: {
    "process.env.SERVE": JSON.stringify(""),
  },
});
