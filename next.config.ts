import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "zkhwexbzoqkznkcqodgo.supabase.co",
      },
    ],
  },
};

export default nextConfig;
