import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  images: {
    // Game art is already served as optimized WebP by the asset CDN; load it directly.
    unoptimized: true,
    remotePatterns: [new URL("https://assets.huaxu.app/glb/**")],
  },
  // Translations are read from content/ by dynamic path, which file tracing can't see.
  outputFileTracingIncludes: {
    "/*": ["content/**/*.json", "data/story/**/*.json"],
  },
  async redirects() {
    return [{ source: "/", destination: "/id", permanent: false }];
  },
};

export default nextConfig;
