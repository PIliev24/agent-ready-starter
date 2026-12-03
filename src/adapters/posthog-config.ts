const EU_HOST = "https://eu.i.posthog.com";

/** Ingestion, asset and UI hosts. EU and US Cloud serve assets from a separate host. */
export function posthogHosts(host: string = EU_HOST) {
  const api = host.replace(/\/+$/, "");
  const cloud = /^https:\/\/(eu|us)\.i\.posthog\.com$/.exec(api)?.[1];
  return {
    api,
    assets: cloud ? `https://${cloud}-assets.i.posthog.com` : api,
    ui: cloud ? `https://${cloud}.posthog.com` : api,
  };
}

/** Path the browser SDK sends to. next.config.ts rewrites it to PostHog. */
export const POSTHOG_PROXY_PATH = "/ingest";

/** Specific rules first: the catch-all would otherwise swallow them. */
export function posthogRewrites(host?: string) {
  const { api, assets } = posthogHosts(host?.trim() || undefined);
  return [
    {
      source: `${POSTHOG_PROXY_PATH}/static/:path*`,
      destination: `${assets}/static/:path*`,
    },
    {
      source: `${POSTHOG_PROXY_PATH}/array/:path*`,
      destination: `${assets}/array/:path*`,
    },
    { source: `${POSTHOG_PROXY_PATH}/:path*`, destination: `${api}/:path*` },
  ];
}
