import mdx from "@mdx-js/rollup";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig(() => {
  return {
    // mdx() debe ir antes que react() -- compila .mdx a JSX que el plugin de
    // React despues transforma. Contenido del blog (Manual_Landing_Blog_SEO).
    // development: false siempre: @mdx-js/rollup lo activa con --mode
    // development (build:dev, vista previa de Lovable) y entonces emite
    // jsxDEV, que el React de produccion no trae -> "n.jsxDEV is not a
    // function" y el blog no carga.
    plugins: [{ enforce: "pre" as const, ...mdx({ development: false }) }, react(), tailwindcss()],
    build: { manifest: true },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== "true",
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === "true" ? null : {},
    },
  };
});
