import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import emdash from "emdash/astro";
import { access, d1, r2 } from "@emdash-cms/cloudflare";
import solid from "@astrojs/solid-js";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://nacia.ryuko.my.id",
  output: "server",
  redirects: { "/admin": "/_emdash/admin/" },
  adapter: cloudflare({
    ...(process.env.PORTFOLIO_LOCAL === "1"
      ? { configPath: "./wrangler.local.jsonc", persistState: true }
      : {}),
    imageService: "compile",
  }),
  integrations: [
    solid({ exclude: ["**/node_modules/emdash/**", "**/node_modules/@emdash-cms/**"] }),
    react({ include: ["**/node_modules/emdash/**", "**/node_modules/@emdash-cms/**"] }),
    emdash({
      database: d1({ binding: "DATABASE" }),
      storage: r2({ binding: "ART_BUCKET" }),
      ...(process.env.PORTFOLIO_LOCAL === "1"
        ? {}
        : {
            auth: access({
              teamDomain: process.env.CF_ACCESS_TEAM_DOMAIN ?? "ryuko4w.cloudflareaccess.com",
              audienceEnvVar: "CF_ACCESS_AUDIENCE",
              defaultRole: 50,
            }),
          }),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: { exclude: ["astro", "@astrojs/cloudflare"] },
  },
});
