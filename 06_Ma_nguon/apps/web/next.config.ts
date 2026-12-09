import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@bt3d/contracts",
    "@bt3d/domain",
    "@bt3d/db",
    "@bt3d/asset-tools",
    "@bt3d/ai",
    "@bt3d/worker",
  ],
  webpack(config) {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".jsx": [".tsx", ".jsx"],
    };
    return config;
  },
};

export default nextConfig;
