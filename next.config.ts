import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // As telas do portal carregam dados no navegador (IndexedDB) nesta fase, então
  // a validação implícita de navegação instantânea só gera avisos. Valida apenas
  // segmentos que declararem `instant` explicitamente.
  experimental: {
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
