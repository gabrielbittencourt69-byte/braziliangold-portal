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
  // Cabeçalhos de segurança em todas as páginas.
  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Ninguém pode embutir o site num iframe (evita golpes de clique disfarçado).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        // Modelo do "Remover fundo" (46 MB): o aparelho baixa uma vez só. Arquivo novo = nome novo.
        source: "/modelos/:file*.onnx",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  poweredByHeader: false,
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
