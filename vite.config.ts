import { defineConfig } from "@tanstack/react-start/config";

// Static build for GitHub Pages (only when GITHUB_PAGES=true, set by the deploy workflow).
const pages = process.env["GITHUB_PAGES"] === "true";
const base = "/phb-glycerol-simulator/";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    ...(pages
      ? {
          spa: { enabled: true },
          prerender: { enabled: true, crawlLinks: false },
          router: { basepath: base },
        }
      : {}),
  },
  ...(pages ? { nitro: false as const, vite: { base } } : {}),
});
