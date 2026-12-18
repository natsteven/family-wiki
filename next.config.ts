import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tunnels / tailnet hosts used to reach `next dev` from other devices.
  allowedDevOrigins: ["*.trycloudflare.com", "*.ts.net", "100.110.205.57", "100.120.91.36", "telly"],
  serverExternalPackages: ["@tensorflow/tfjs-node", "@vladmandic/face-api", "canvas"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Never let a browser guess a type other than the one we send.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Invite/reset links carry a token in the URL; don't leak it (or
          // any other path) to other sites.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
