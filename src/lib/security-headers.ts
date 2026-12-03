type Directives = Record<string, readonly string[]>;

export type HeaderEnv = { dev: boolean; vercelPreview: boolean };

// Vercel injects its toolbar and Comments into Preview deployments only.
const VERCEL_TOOLBAR: Directives = {
  "script-src": ["https://vercel.live"],
  "style-src": ["https://vercel.live"],
  "img-src": ["https://vercel.live", "https://vercel.com"],
  "font-src": ["https://vercel.live", "https://assets.vercel.com"],
  "connect-src": ["https://vercel.live", "wss://ws-us3.pusher.com"],
  "frame-src": ["https://vercel.live"],
};

// Browsers honour these even before the full policy is enforced, and nothing in the app needs them relaxed.
const ENFORCED: Directives = {
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
};

/**
 * PostHog goes through the /ingest rewrite, Sentry through its tunnel and
 * next/font self-hosts the fonts, so the app itself needs no third-party origin.
 * 'unsafe-inline' covers Next's inline bootstrap scripts and the theme script
 * in the root layout; a nonce would force every page to render dynamically.
 */
function reportOnly({ dev, vercelPreview }: HeaderEnv): Directives {
  const base: Directives = {
    "default-src": ["'self'"],
    // React reconstructs server error stacks with eval in development only.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'"],
    "frame-src": vercelPreview ? [] : ["'none'"],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "form-action": ["'self'"],
    ...ENFORCED,
  };
  if (!vercelPreview) return base;
  return Object.fromEntries(
    Object.entries(base).map(([name, sources]) => [
      name,
      [...sources, ...(VERCEL_TOOLBAR[name] ?? [])],
    ]),
  );
}

function serialize(directives: Directives): string {
  return Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");
}

export function securityHeaders(env: HeaderEnv) {
  return [
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains",
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    { key: "Content-Security-Policy", value: serialize(ENFORCED) },
    {
      key: "Content-Security-Policy-Report-Only",
      value: serialize(reportOnly(env)),
    },
  ];
}
