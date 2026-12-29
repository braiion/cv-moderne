import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 90 is for the stills and the screens of the 3D scene: at 75, the eyes lose their colour.
  images: { qualities: [75, 90] },
  // Files of the 3D scene asked for by version (see lib/showroom/files.ts) never change.
  headers: async () => [{
    source: "/showroom/:file*",
    has: [{ type: "query", key: "v" }],
    headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
  }],
};

export default nextConfig;
