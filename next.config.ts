import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Briefly reuse visited routes in this tab. Server actions invalidate on writes.
  experimental: { staleTimes: { dynamic: 15, static: 30 } },
};

export default nextConfig;
