import type { NextConfig } from "next";

// The Content-Security-Policy is set per request (with a nonce) in
// src/middleware.ts.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  // The scanner pages need the camera; nothing else on the site does.
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Lets /sw.js (served from the site root) control only the delegate portal.
      {
        source: "/sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/portal" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
  serverExternalPackages: ["better-sqlite3", "sharp", "nodemailer"],
  // data/ holds keys and personal records: never trace it into a build output.
  outputFileTracingExcludes: {
    "/**": ["./data/**", "./.snapshots/**"],
  },
  experimental: {
    // The middleware buffers request bodies and silently cuts them off at 10 MB
    // by default; uploads here go up to 50 MB (database import).
    middlewareClientMaxBodySize: "55mb",
  },
  eslint: { ignoreDuringBuilds: true },
  poweredByHeader: false,
};

export default nextConfig;
