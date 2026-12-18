import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tunnels / tailnet hosts used to reach `next dev` from other devices.
  allowedDevOrigins: ["*.trycloudflare.com", "*.ts.net", "100.110.205.57"],
  serverExternalPackages: ["@tensorflow/tfjs-node", "@vladmandic/face-api", "canvas"],
};

export default nextConfig;
