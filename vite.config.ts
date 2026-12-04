import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import solid from "@solidjs/vite-plugin";
import { VitePWA } from "vite-plugin-pwa";

const base = process.env.BASE_PATH ?? "/hushqode/";
const version = process.env.VITE_APP_VERSION ?? "0.0.0-dev";
const commit = (process.env.GITHUB_SHA ?? "local").slice(0, 7);
const buildDate = new Date().toISOString().slice(0, 10);

const WASM_ID = "virtual:zxing-reader-wasm";
const WASM_FILE = fileURLToPath(
  new URL("./node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", import.meta.url),
);

function inlineWasm(): Plugin {
  return {
    name: "hushqode-inline-wasm",
    resolveId(id) {
      return id === WASM_ID ? `\0${WASM_ID}` : null;
    },
    load(id) {
      if (id !== `\0${WASM_ID}`) {
        return null;
      }
      const data = readFileSync(WASM_FILE).toString("base64");
      return `export default "data:application/wasm;base64,${data}";`;
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    inlineWasm(),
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
