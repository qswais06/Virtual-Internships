import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // The dev indicator overlaps the workspace navigation on small screens.
  devIndicators: false,
  // the free voice on this machine loads native code
  serverExternalPackages: ["kokoro-js", "@huggingface/transformers", "onnxruntime-node"],
  turbopack: { root: path.join(__dirname) },
};

export default nextConfig;
