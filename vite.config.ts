import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";
import { VitePWA } from "vite-plugin-pwa";

const base = process.env.BASE_PATH ?? "/hushqode/";
const version = process.env.VITE_APP_VERSION ?? "0.0.0-dev";
const commit = (process.env.GITHUB_SHA ?? "local").slice(0, 7);
const buildDate = new Date().toISOString().slice(0, 10);

export default defineConfig({
  base,
  plugins: [
    solid({ start: true }),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      manifest: false,
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,webmanifest,wasm}"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit),
    __APP_BUILD_DATE__: JSON.stringify(buildDate),
  },
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    target: "es2022",
  },
});
