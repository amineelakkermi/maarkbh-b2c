import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Next 16 defaults the optimizer's cache TTL to 4 hours. Replacing a file
    // under public/ (same URL) kept serving the OLD optimized variants for
    // hours — new text/CSS showed up but the image did not. 60s makes a
    // swapped asset show up on the next reload.
    minimumCacheTTL: 60,
  },
  experimental: {
    // Turbopack's on-disk dev cache (on by default in Next 16) kept serving
    // stale builds of app/globals.css — edits were missed or reverted to an
    // older compile, so new classes silently rendered unstyled. Off = every
    // `next dev` starts from a fresh compile (slightly slower cold start).
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;
