import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // The dev indicator overlaps the workspace navigation on small screens.
  devIndicators: false,
  turbopack: { root: path.join(__dirname) },
};

export default nextConfig;
