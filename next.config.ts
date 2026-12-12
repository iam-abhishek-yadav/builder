import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/** Clerk's Frontend API host (e.g. clerk.builderonline.site), encoded in the publishable key. */
function clerkFrontendApi(): string | null {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const encoded = key.replace(/^pk_(test|live)_/, "");
  if (!encoded || encoded === key) return null;
  const host = Buffer.from(encoded, "base64")
    .toString("utf8")
    .replace(/\$$/, "");
  return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
}

const clerk = clerkFrontendApi();

/**
 * Static CSP: Cache Components (partial prerendering) can't use per-request nonces, so inline
 * scripts stay allowed. It still blocks scripts from other origins, plugins, <base> hijacking,
 * framing (clickjacking) and form posts elsewhere, and limits where a page can send data.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""} ${clerk ?? ""} https://challenges.cloudflare.com`,
  `connect-src 'self' ${clerk ?? ""} https://clerk-telemetry.com https://*.clerk-telemetry.com https://img.clerk.com`,
  "style-src 'self' 'unsafe-inline'",
  // Avatars from hosts next/image doesn't optimize load directly (see user-avatar.tsx).
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "frame-src 'self' https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
  .map((d) => d.replace(/\s+/g, " ").trim())
  .join("; ");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  partialPrefetching: true,
  // experimental.inlineCss was measured (2026-12-12) and left off: it also copies the CSS into the
  // RSC payload, so HTML grew from ~35 KB to ~125 KB gzipped and mobile FCP got ~120 ms slower.
  // Roadmaps and study plans were removed. Old links land somewhere useful; temporary (307) so
  // /roadmaps can be reused if roadmaps come back.
  async redirects() {
    return [
      { source: "/roadmaps", destination: "/learn", permanent: false },
      { source: "/roadmaps/:slug*", destination: "/learn", permanent: false },
      { source: "/plan", destination: "/review", permanent: false },
    ];
  },
  images: {
    // Avatar hosts (keep in sync with OPTIMIZED_HOSTS in src/components/user-avatar.tsx).
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "images.clerk.dev" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
