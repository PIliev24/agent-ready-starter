import { describe, expect, it } from "vitest";
import { posthogHosts, posthogRewrites } from "./posthog-config";

describe("posthogRewrites", () => {
  it("proxies /ingest to EU Cloud when no host is set", () => {
    expect(posthogRewrites(undefined)).toEqual([
      {
        source: "/ingest/static/:path*",
        destination: "https://eu-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/array/:path*",
        destination: "https://eu-assets.i.posthog.com/array/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://eu.i.posthog.com/:path*",
      },
    ]);
  });

  it("treats a blank or whitespace host as unset and drops a trailing slash", () => {
    expect(posthogRewrites("  ")[2]?.destination).toBe(
      "https://eu.i.posthog.com/:path*",
    );
    expect(posthogRewrites("https://eu.i.posthog.com/")[2]?.destination).toBe(
      "https://eu.i.posthog.com/:path*",
    );
  });
});

describe("posthogHosts", () => {
  it.each([
    [
      "https://us.i.posthog.com",
      {
        api: "https://us.i.posthog.com",
        assets: "https://us-assets.i.posthog.com",
        ui: "https://us.posthog.com",
      },
    ],
    [
      "https://ph.example.com",
      {
        api: "https://ph.example.com",
        assets: "https://ph.example.com",
        ui: "https://ph.example.com",
      },
    ],
  ])("%s", (host, expected) => {
    expect(posthogHosts(host)).toEqual(expected);
  });
});
