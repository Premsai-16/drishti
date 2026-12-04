import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const runtimeFiles = [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
];
const runtimeFile = (name: string) =>
  readFileSync(
    fileURLToPath(
      new URL("../node_modules/onnxruntime-web/dist/" + name, import.meta.url),
    ),
  );
export default defineConfig({
  envDir: "..",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "tf-core", test: /node_modules\/@tensorflow\/tfjs-core\// },
            { name: "tf-webgl", test: /node_modules\/@tensorflow\/tfjs-backend-webgl\// },
          ],
        },
      },
    },
  },
  worker: { format: "es" },
  plugins: [
    {
      name: "local-currency-runtime",
      configureServer(server) {
        server.middlewares.use("/vision/inr", (req, res, next) => {
          const file = req.url?.split("?", 1)[0]?.slice(1);
          if (!runtimeFiles.includes(file || "")) return next();
          res.setHeader(
            "Content-Type",
            file!.endsWith(".wasm") ? "application/wasm" : "text/javascript",
          );
          res.end(runtimeFile(file!));
        });
      },
      generateBundle() {
        for (const file of runtimeFiles)
          this.emitFile({
            type: "asset",
            fileName: "vision/inr/" + file,
            source: runtimeFile(file),
          });
      },
    },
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
            options: { cacheName: "drishti-vision-v2" },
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
        background_color: "#f6f5fc",
        theme_color: "#30208b",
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
