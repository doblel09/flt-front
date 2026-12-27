import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security/headers";

const nextConfig: NextConfig = {
  // Pruebas desde otro dispositivo de la red: DEV_ORIGINS=192.168.0.94 npm run dev (docs/correr-en-local.md, sección 11).
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean),
  output: "standalone",
  // END-05 (028.9): la política de contenido y las demás cabeceras en toda página. Ver lib/security/headers.ts.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(process.env, process.env.NODE_ENV === "development") }];
  },
  // Túnel temporal (docs/correr-en-local.md, sección 12): con API_PROXY_TARGET la web reenvía /v1 a la API para que todo salga por un solo origen.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    return target ? [{ source: "/v1/:path*", destination: `${target}/v1/:path*` }] : [];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
