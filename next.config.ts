import type { NextConfig } from "next";

// PostHog's ingestion host, e.g. https://eu.i.posthog.com. Assets live on a
// sibling host and the dashboard on the same region without the `.i`, so both
// are derived rather than needing their own environment variables.
const posthogHost =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";

// /ingest proxies straight to this host, so a typo would quietly turn the site
// into a proxy for somewhere else. Fail the build instead.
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
// Everything the site loads comes from its own origin: PostHog goes through
// the /ingest rewrite and next/font self-hosts the fonts. The one external
// resource is artist artwork, hotlinked from Spotify's image CDN.
//
// script-src keeps 'unsafe-inline' on purpose. The App Router inlines its
// flight data and the theme script, and the alternative (a per-request nonce)
// forces every page to render dynamically, which would undo the static
// artist pages. The policy still blocks scripts from any other origin, and
// object-src, base-uri, form-action and frame-ancestors close the other
// common injection routes.
//
// Vercel preview deployments inject the vercel.live feedback toolbar, so it
// is allowed there and nowhere else.
const isPreview = process.env.VERCEL_ENV === "preview";
const vercelLive = isPreview ? " https://vercel.live" : "";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${vercelLive}`,
  `style-src 'self' 'unsafe-inline'${vercelLive}`,
  `img-src 'self' data: blob: https://i.scdn.co${vercelLive}`,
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
  // PostHog's ingestion endpoints are sensitive to a trailing-slash redirect
  // being inserted in front of them.
  skipTrailingSlashRedirect: true,

  async rewrites() {
    return [
      // Analytics served from our own origin. A request to a known analytics
      // domain is blocked by every standard blocklist; a request to
      // /ingest/... on our own domain is not.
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
        // Both hosts served 200 with identical content and no canonical.
        // Search Console is a Domain property, so consolidating on www needs
        // no re-verification, and www is where the indexed pages already are.
        source: "/:path*",
        has: [{ type: "host", value: "topsongs.io" }],
        destination: "https://www.topsongs.io/:path*",
        permanent: true,
      },
      {
        // Redirect old /:slug artist URLs to /artist/:slug.
        //
        // Every real top-level route has to be listed here or it gets swallowed:
        // this rule runs before rewrites and before the filesystem, so a missing
        // entry turns a working page into a 308 to /artist/<page>, which then
        // 404s because the slug is not an artist. Add to this list when adding a
        // top-level route.
        //
        // Only single-segment, slug-shaped paths qualify ([a-z0-9-]+, the same
        // shape every artist slug has). Scanner probes like /wp-login.php,
        // /.env or /wp-admin/setup.php, and root files like /llms.txt or
        // /ads.txt, used to be redirected into /artist/* too.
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
          // Vercel already sends this on its own domains; stating it here keeps
          // it if the site ever moves or the platform default changes.
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
