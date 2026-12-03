import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";
import { posthogRewrites } from "./src/adapters/posthog-config";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // PostHog capture paths end in a slash (/ingest/e/). The default 308 to
  // the slashless path would drop the event.
  skipTrailingSlashRedirect: true,
  headers: async () => [
    {
      source: "/:path*",
      headers: securityHeaders({
        dev: process.env.NODE_ENV === "development",
        vercelPreview: process.env.VERCEL_ENV === "preview",
      }),
    },
  ],
  // PostHog through our own origin, so ad blockers and CSP leave it alone.
  rewrites: async () => posthogRewrites(process.env.NEXT_PUBLIC_POSTHOG_HOST),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const uploadSourceMaps = Boolean(process.env.SENTRY_AUTH_TOKEN);

// The Sentry Vercel integration sets SENTRY_AUTH_TOKEN, SENTRY_ORG and
// SENTRY_PROJECT. Without the token the build uploads nothing.
export default withSentryConfig(createNextIntlPlugin()(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  release: {
    name: process.env.VERCEL_GIT_COMMIT_SHA,
    create: uploadSourceMaps,
  },
  sourcemaps: { disable: !uploadSourceMaps },
  widenClientFileUpload: uploadSourceMaps,
  // Served by src/app/sentry-tunnel/route.ts, which forwards only the
  // envelope. The neutral path dodges ad blockers.
  tunnelRoute: "/monitoring",
  suppressOnRouterTransitionStartWarning: true,
  telemetry: false,
});
