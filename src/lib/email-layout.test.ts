import { describe, expect, it } from "vitest";
import { renderEmail } from "./email-layout";

describe("renderEmail", () => {
  it("escapes copy in the HTML and keeps the link in the text part", () => {
    const email = renderEmail({
      subject: "Hi",
      heading: "<b>Welcome</b>",
      paragraphs: ["Tom & Jerry"],
      action: { label: "Open", url: "https://app.example/a?b=1&c=2" },
    });
    expect(email.html).toContain("&lt;b&gt;Welcome&lt;/b&gt;");
    expect(email.html).toContain("Tom &amp; Jerry");
    expect(email.html).toContain('href="https://app.example/a?b=1&amp;c=2"');
    expect(email.text).toContain("Open: https://app.example/a?b=1&c=2");
  });
});
