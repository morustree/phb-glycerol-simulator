import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

// Static build for GitHub Pages (only when GITHUB_PAGES=true, set by the deploy workflow).
const pages = process.env["GITHUB_PAGES"] === "true";
const base = "/phb-glycerol-simulator/";

export default defineConfig({
  plugins: [
    tanstackStart({
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
      ...(pages
        ? {
            spa: { enabled: true },
            prerender: { enabled: true, crawlLinks: false },
            router: { basepath: base },
          }
        : {}),
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  ...(pages ? { base } : {}),
});
