import type { NextConfig } from "next";

// Фото з Supabase Storage (публічні бакети) для next/image
const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname
  } catch {
    return ""
  }
})()

const nextConfig: NextConfig = {
  deploymentId: process.env.LUMYN_RELEASE,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
        { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; media-src 'self' https: blob:; connect-src 'self' https: wss:; font-src 'self' data:; frame-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'" },
      ] },
      { source: "/:path((?!embed(?:/|$)).*)", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
    ]
  },
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  async redirects() {
    return [
      // старий сайт: Google досі показує ці сторінки як sitelinks
      { source: "/apps", destination: "/welcome", permanent: true },
      { source: "/apps/:path*", destination: "/welcome", permanent: true },
      { source: "/download", destination: "/welcome", permanent: true },
      { source: "/download/:path*", destination: "/welcome", permanent: true },
      // www → apex (канонічна адреса)
      { source: "/:path*", has: [{ type: "host", value: "www.lumyn.space" }], destination: "https://lumyn.space/:path*", permanent: true },
    ]
  },
  cacheComponents: true,
  partialPrefetching: true,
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
