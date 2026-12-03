import { describe, expect, it } from "vitest";
import { safeCallbackPath } from "./service";

describe("safeCallbackPath", () => {
  it.each([
    [undefined, "/notes"],
    ["/account", "/account"],
    ["/notes?x=1", "/notes?x=1"],
    ["https://evil.example", "/notes"],
    ["//evil.example", "/notes"],
    ["/\\evil.example", "/notes"],
    ["notes", "/notes"],
  ])("%s -> %s", (input, expected) => {
    expect(safeCallbackPath(input)).toBe(expected);
  });
});
