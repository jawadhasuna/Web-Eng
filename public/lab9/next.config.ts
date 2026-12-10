import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite loads its own WebAssembly files, so Next.js must not bundle it.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
