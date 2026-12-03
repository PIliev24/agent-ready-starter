import { describe, expect, it } from "vitest";
import { scrubBreadcrumb, scrubEvent, sentryOptions } from "./sentry-options";

describe("sentryOptions", () => {
  it("stays off without a DSN", () => {
    expect(sentryOptions(undefined, "development").enabled).toBe(false);
  });
});

describe("scrubEvent", () => {
  it("keeps only the user id and drops query strings, emails and bound params", () => {
    const event = scrubEvent({
      message: "insert failed for ada@example.com\nparams: ada@example.com,x",
      user: { id: "user_1", email: "ada@example.com", ip_address: "1.2.3.4" },
      request: {
        url: "https://app.example/api/auth/magic-link/verify?token=secret",
        method: "GET",
        cookies: { session: "secret" },
      },
      extra: { detail: "Key (email)=(ada@example.com) already exists" },
    });
    expect(event.user).toEqual({ id: "user_1" });
    expect(event.request).toEqual({
      url: "https://app.example/api/auth/magic-link/verify",
      method: "GET",
    });
    expect(event.message).toBe("insert failed for [email]");
    expect(JSON.stringify(event)).not.toContain("ada@example.com");
    expect(JSON.stringify(event)).not.toContain("secret");
  });
});

describe("scrubBreadcrumb", () => {
  it("drops console breadcrumbs and strips URL queries", () => {
    expect(scrubBreadcrumb({ category: "console", message: "x" })).toBeNull();
    expect(
      scrubBreadcrumb({
        category: "navigation",
        data: { from: "/a?token=1", to: "/b#x" },
      })?.data,
    ).toEqual({ from: "/a", to: "/b" });
  });
});
