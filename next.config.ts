import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pruebas desde otro dispositivo de la red: DEV_ORIGINS=192.168.0.94 npm run dev (docs/correr-en-local.md, sección 11).
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean),
  output: "standalone",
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
