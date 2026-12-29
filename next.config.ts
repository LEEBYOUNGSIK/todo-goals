import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // E2E 서버가 개발 서버와 빌드 폴더를 두고 다투지 않도록 분리한다.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["mongoose"],
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
