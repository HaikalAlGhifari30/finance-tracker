import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Cache dynamic route segments on the client for 30s so switching back and forth
    // between FinTrack menus is instant (mutations still invalidate via revalidatePath/router.refresh).
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
    optimizePackageImports: ["lucide-react", "date-fns"],
  },
};

export default nextConfig;
