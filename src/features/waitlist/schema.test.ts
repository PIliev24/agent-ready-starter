import { describe, expect, it } from "vitest";
import { joinWaitlistInput } from "./schema";

describe("joinWaitlistInput", () => {
  it("normalizes the email so one person is one row", () => {
    expect(joinWaitlistInput.parse({ email: "  Ada@Example.COM " })).toEqual({
      email: "ada@example.com",
    });
  });

  it("rejects a malformed email with a translatable key", () => {
    const result = joinWaitlistInput.safeParse({ email: "nope" });
    expect(result.error?.issues[0]?.message).toBe("invalidEmail");
  });
});
