import type { NextConfig } from "next";

const production = process.env.NODE_ENV === "production";
const authOrigin = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
  ? `https://${process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN}`
  : "";

const nextConfig: NextConfig = {
  reactCompiler: true,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
        ...(production ? [{
          key: "Content-Security-Policy-Report-Only",
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https://img.youtube.com",
            `connect-src 'self' https://*.googleapis.com https://noembed.com ${authOrigin}`,
            `frame-src 'self' ${authOrigin}`,
          ].join("; "),
        }] : []),
      ],
    }];
  },
};

export default nextConfig;
