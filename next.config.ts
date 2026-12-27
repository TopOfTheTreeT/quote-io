import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: false,
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3", "occt-import-js"],
  experimental: {
    proxyClientMaxBodySize: "150mb",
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
