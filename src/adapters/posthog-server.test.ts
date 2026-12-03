import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => {} }));
const { createServerAnalytics } = await import("./posthog-server");

function fakeClient() {
  const sent: unknown[] = [];
  return {
    sent,
    client: {
      captureImmediate: vi.fn(async (message: unknown) => {
        sent.push(message);
      }),
      shutdown: vi.fn(async () => {}),
    },
  };
}

describe("createServerAnalytics", () => {
  it("sends a valid event and shuts the client down", async () => {
    const { sent, client } = fakeClient();
    const analytics = createServerAnalytics({
      newClient: () => client,
      defer: () => {
        throw new Error("outside a request");
      },
    });
    await analytics.capture("user_1", "waitlist_joined", { source: "home" });
    expect(sent).toEqual([
      {
        distinctId: "user_1",
        event: "waitlist_joined",
        properties: { source: "home" },
      },
    ]);
    expect(client.shutdown).toHaveBeenCalledOnce();
  });

  it("drops an event keyed by an email", async () => {
    const { sent, client } = fakeClient();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const analytics = createServerAnalytics({
      newClient: () => client,
      defer: (task) => void task(),
    });
    await analytics.capture("a@example.com", "note_created", {});
    expect(sent).toEqual([]);
  });
});
