import { describe, expect, it } from "vitest";
import { distinctId, parseAnalyticsEvent } from "./analytics-events";

describe("analytics events", () => {
  it("passes known props", () => {
    expect(parseAnalyticsEvent("waitlist_joined", { source: "home" })).toEqual({
      source: "home",
    });
  });

  it("rejects unknown props, so personal data cannot ride along", () => {
    expect(
      parseAnalyticsEvent("note_created", { email: "a@example.com" }),
    ).toBeNull();
  });

  it("never accepts an email as the distinct id", () => {
    expect(distinctId.safeParse("a@example.com").success).toBe(false);
    expect(distinctId.safeParse("user_123").success).toBe(true);
  });
});
