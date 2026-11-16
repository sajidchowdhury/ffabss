import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Type errors now fail the build (tsconfig excludes sandbox-only
  // examples/ and skills/ directories from typechecking).
  reactStrictMode: false,
};

export default nextConfig;
