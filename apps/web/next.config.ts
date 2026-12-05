import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@sellsquad/db",
    "@sellsquad/auth",
    "@sellsquad/billing",
    "@sellsquad/ai",
    "@sellsquad/storage",
  ],
};

export default nextConfig;
