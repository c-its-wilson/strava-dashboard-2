/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { publishDataOnBuild } from "./scripts/lib/publish-training-data.ts";

/**
 * BASE_PATH lets the same build work at a domain root ("/", the default) or
 * under a GitHub Pages project path ("/<repo>/"). The deploy workflow sets it
 * from actions/configure-pages.
 */
function basePath(): string {
  const raw = process.env.BASE_PATH?.trim();
  if (!raw) return "/";
  const withLeading = raw.startsWith("/") ? raw : `/${raw}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

const base = basePath();
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    publishDataOnBuild(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Training Log",
        short_name: "Training",
        description: "A personal training log: runs, rides and everything in between.",
        display: "standalone",
        theme_color: "#0a0c10",
        background_color: "#0a0c10",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App shell is precached; the training data file is NOT (it changes daily).
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // Hash routing means the only page is <base>/. Restricting the fallback to
        // it stops the service worker answering navigations for other sites on
        // the same origin (e.g. other GitHub Pages project sites at /<repo>/).
        // Workbox matches pathname + search, so allow any query string (?ref=...).
        navigateFallbackAllowlist: [new RegExp(`^${escapeRegExp(base)}(?:index\\.html)?(?:\\?.*)?$`)],
        runtimeCaching: [
          {
            // Fresh data when online; cached copy when offline or the network is slow.
            urlPattern: ({ url }) => url.pathname.endsWith("/data/training-data.json"),
            handler: "NetworkFirst",
            options: {
              cacheName: "training-data",
              networkTimeoutSeconds: 4,
              // Strava's API policy limits caching of its data to 7 days.
              expiration: { maxEntries: 2, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "react", test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/, priority: 10 }],
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/unit/setup.ts"],
    restoreMocks: true,
  },
});
