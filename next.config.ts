import type { NextConfig } from "next";

const API_BACKEND = process.env.API_BACKEND_URL || "http://localhost:8080";

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_BACKEND}/api/:path*`,
      },
      {
        source: "/swagger",
        destination: `${API_BACKEND}/swagger`,
      },
      {
        source: "/swagger.yaml",
        destination: `${API_BACKEND}/swagger.yaml`,
      },
    ];
  },
};

export default nextConfig;
