
import type { NextConfig } from "next";

const basePath =
  process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Generate static website files
  output: "export",

  // GitHub Pages repository path
  basePath: basePath,

  // Generate routes with trailing slash
  trailingSlash: true,

  // GitHub Pages does not support Next.js image optimization
  images: {
    unoptimized: true,
  },

  // Keep your existing experimental configuration
  experimental: {
    agentFeedback: true,
  },

  // Enable React Compiler
  reactCompiler: true,

  // Keep your existing Turbopack CSS configuration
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
