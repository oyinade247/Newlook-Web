import type { NextConfig } from "next";

const apiOrigin = (() => {
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1").origin;
    return origin && origin !== "null" ? origin : "http://localhost:8000";
  } catch {
    return "http://localhost:8000";
  }
})();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Hide the floating Next.js "N" badge during local development (it never ships to production).
  devIndicators: false,
  // CMS images and seeded media are served by the API (or the R2 CDN set in S3_PUBLIC_BASE_URL).
  images: {
    remotePatterns: [
      new URL(`${apiOrigin}/**`),
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "**.r2.cloudflarestorage.com" },
    ],
  },
};

export default nextConfig;
