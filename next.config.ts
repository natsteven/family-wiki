import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.trycloudflare.com"],
  serverExternalPackages: ["@tensorflow/tfjs-node", "@vladmandic/face-api", "canvas"],
};

export default nextConfig;
