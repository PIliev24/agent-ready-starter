import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { serverEnvSchema } = await import("./env");

const base = { DATABASE_URL: "postgresql://app:app@127.0.0.1:5432/app" };

describe("serverEnvSchema", () => {
  it("needs only DATABASE_URL", () => {
    expect(serverEnvSchema.parse(base)).toMatchObject(base);
  });

  it("treats blank values as unset", () => {
    const env = serverEnvSchema.parse({ ...base, STRIPE_SECRET_KEY: " " });
    expect(env.STRIPE_SECRET_KEY).toBeUndefined();
  });

  it("rejects a key of the wrong shape instead of silently using it", () => {
    expect(
      serverEnvSchema.safeParse({ ...base, STRIPE_SECRET_KEY: "pk_test_1" })
        .success,
    ).toBe(false);
    expect(
      serverEnvSchema.safeParse({ ...base, BETTER_AUTH_SECRET: "short" })
        .success,
    ).toBe(false);
  });

  it("refuses to start without a database", () => {
    expect(serverEnvSchema.safeParse({}).success).toBe(false);
  });
});
