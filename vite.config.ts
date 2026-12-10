import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
    }),
    react(),
    nitro({
      preset: "node-server",
      serveStatic: true,
      routeRules: {
        "/sw.js": { headers: { "cache-control": "no-store" } },
        "/manifest.webmanifest": { headers: { "cache-control": "no-store" } },
      },
      rolldownConfig: {
        external: [/^firebase-admin(\/|$)/, /^googleapis(\/|$)/],
      },
    }),
  ],
});
