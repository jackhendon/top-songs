import type { NextConfig } from "next";

// PostHog's ingestion host, for example https://eu.i.posthog.com. The assets
// and dashboard hosts are worked out from it, so they need no variables.
const posthogHost =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";

// /ingest forwards to this host, so a typo would make the site a proxy for
// some other site. Fail the build instead.
if (!/^https:\/\/[a-z0-9-]+\.i\.posthog\.com$/.test(posthogHost)) {
  throw new Error(
    `NEXT_PUBLIC_POSTHOG_HOST must look like https://<region>.i.posthog.com, got ${JSON.stringify(posthogHost)}`,
  );
}
const posthogAssetHost = posthogHost.replace(
  /^(https:\/\/[a-z0-9-]+)\.i\.posthog\.com$/,
  "$1-assets.i.posthog.com",
);

// Content Security Policy.
//
// Everything loads from our own domain. PostHog goes through /ingest and
// next/font serves the fonts.
//
// script-src allows 'unsafe-inline' because the App Router inlines scripts,
// including the theme script. The alternative, a nonce per request, would stop
// artist pages being static. Scripts from other domains are still blocked,
// and object-src, base-uri, form-action and frame-ancestors are locked down.
//
// Vercel preview deployments add the vercel.live toolbar, so it is allowed
// there only.
const isPreview = process.env.VERCEL_ENV === "preview";
const vercelLive = isPreview ? " https://vercel.live" : "";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${vercelLive}`,
  `style-src 'self' 'unsafe-inline'${vercelLive}`,
  `img-src 'self' data: blob:${vercelLive}`,
  "font-src 'self' data:",
  `connect-src 'self'${isPreview ? " https://vercel.live wss://ws-us3.pusher.com" : ""}`,
  `frame-src ${isPreview ? "https://vercel.live" : "'none'"}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  // PostHog's endpoints break if a trailing-slash redirect is added.
  skipTrailingSlashRedirect: true,

  async rewrites() {
    return [
      // Analytics through our own domain, which ad blockers do not block.
      {
        source: "/ingest/static/:path*",
        destination: `${posthogAssetHost}/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${posthogHost}/:path*`,
      },
    ];
  },

  async redirects() {
    return [
      {
        // Send the bare domain to www, where the indexed pages already are.
        source: "/:path*",
        has: [{ type: "host", value: "topsongs.io" }],
        destination: "https://www.topsongs.io/:path*",
        permanent: true,
      },
      {
        // Redirect old /:slug artist URLs to /artist/:slug.
        //
        // This rule runs before the app's own routes. Every top-level route
        // must be in this list, or it will redirect to /artist/<route> and
        // 404. Add new top-level routes here.
        //
        // Only single-segment paths shaped like a slug ([a-z0-9-]+) match, so
        // files like /llms.txt and probes like /wp-login.php are left alone.
        source:
          "/:slug((?!directory|faq|privacy|profile|api|artist|daily|higher-lower|ingest|genre|_next|favicon|robots|sitemap|opengraph-image)[a-z0-9-]+)",
        destination: "/artist/:slug",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()",
          },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          // Vercel sends this already. Setting it here keeps it if that changes.
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        // The quiz's song lists are data, not pages for search results.
        source: "/songs/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        // /directory reads ?page= and ?q=, so Next renders it on every request
        // with Cache-Control: no-store, and every crawler hit on its 30 pages
        // was a function call plus ~47 KB of origin transfer. Its content only
        // changes on deploy. This header is read by Vercel's CDN only, so
        // browsers still revalidate, and Next does not overwrite it.
        source: "/directory",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: "max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
