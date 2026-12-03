import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

async function errors(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((m) => m.severity === 2)
    .map((m) => `${m.ruleId}: ${m.message}`);
}

const SERVICE_PURE =
  "boundaries/dependencies: service.ts is pure: take deps as the first argument.";
const VENDOR = (name: string) =>
  `no-restricted-imports: '${name}' import is restricted from being used by a pattern. Vendor SDKs live in src/adapters/ or src/db/client.ts only.`;

describe("architecture lint", () => {
  it.each([
    [
      "service.ts importing the deps root",
      "src/features/notes/service.ts",
      'import { getDeps } from "@/deps";\nexport const d = getDeps;\n',
      [
        "no-restricted-imports: '@/deps' import is restricted from being used by a pattern. service.ts is pure: take deps as the first argument.",
        SERVICE_PURE,
      ],
    ],
    [
      "service.ts importing next",
      "src/features/notes/service.ts",
      'import { after } from "next/server";\nexport const a = after;\n',
      [
        "no-restricted-imports: 'next/server' import is restricted from being used by a pattern. service.ts is pure: no framework imports.",
      ],
    ],
    [
      "service.ts importing next-intl",
      "src/features/notes/service.ts",
      'import { useTranslations } from "next-intl";\nexport const t = useTranslations;\n',
      [
        "no-restricted-imports: 'next-intl' import is restricted from being used by a pattern. service.ts is pure: no framework imports.",
      ],
    ],
    [
      "a feature importing another feature",
      "src/features/notes/service.ts",
      'import { email } from "@/features/waitlist/schema";\nexport const e = email;\n',
      [
        "boundaries/dependencies: feature may not import feature here. See AGENTS.md.",
      ],
    ],
    [
      "an adapter importing a feature",
      "src/adapters/bad.ts",
      'import { email } from "@/features/waitlist/schema";\nexport const e = email;\n',
      [
        "boundaries/dependencies: adapters may not import feature here. See AGENTS.md.",
      ],
    ],
    [
      "a feature importing an adapter",
      "src/features/notes/queries.ts",
      'import { systemClock } from "@/adapters/system-clock";\nexport const c = systemClock;\n',
      [
        "boundaries/dependencies: feature may not import adapters here. See AGENTS.md.",
      ],
    ],
    [
      "a component importing the deps root",
      "src/features/notes/components/bad.tsx",
      'import { getDeps } from "@/deps";\nexport const d = getDeps;\n',
      [
        "boundaries/dependencies: Client code (components/, hooks/) may not import server-only modules.",
      ],
    ],
    [
      "a route importing a feature's service",
      "src/app/bad/page.tsx",
      'import { listNotes } from "@/features/notes/service";\nexport const l = listNotes;\n',
      [
        "boundaries/dependencies: app may not import feature here. See AGENTS.md.",
      ],
    ],
    [
      "lib importing a feature",
      "src/lib/bad.ts",
      'import { email } from "@/features/waitlist/schema";\nexport const e = email;\n',
      [
        "boundaries/dependencies: lib may not import feature here. See AGENTS.md.",
      ],
    ],
    [
      "ports importing an adapter",
      "src/ports/bad.ts",
      'import { noopAnalytics } from "@/adapters/noop-analytics";\nexport const n = noopAnalytics;\n',
      [
        "boundaries/dependencies: ports may not import adapters here. See AGENTS.md.",
      ],
    ],
    [
      "a feature importing the Stripe SDK",
      "src/features/billing/queries.ts",
      'import Stripe from "stripe";\nexport const s = Stripe;\n',
      [VENDOR("stripe")],
    ],
    [
      "a feature importing Better Auth",
      "src/features/auth/queries.ts",
      'import { betterAuth } from "better-auth";\nexport const b = betterAuth;\n',
      [VENDOR("better-auth")],
    ],
    [
      "a feature importing node-postgres",
      "src/features/notes/queries.ts",
      'import { Pool } from "pg";\nexport const p = Pool;\n',
      [VENDOR("pg")],
    ],
    [
      "lib importing the Sentry SDK",
      "src/lib/action.ts",
      'import * as Sentry from "@sentry/nextjs";\nexport const s = Sentry;\n',
      [VENDOR("@sentry/nextjs")],
    ],
    [
      "a route other than the tunnel importing a Sentry adapter",
      "src/app/layout.tsx",
      'import { POST } from "@/adapters/sentry-tunnel";\nexport const p = POST;\n',
      [
        "boundaries/dependencies: app may not import adapters here. See AGENTS.md.",
      ],
    ],
    [
      "the client root importing a server adapter",
      "src/app/providers.tsx",
      'import { posthogServerAnalytics } from "@/adapters/posthog-server";\nexport const s = posthogServerAnalytics;\n',
      [
        "boundaries/dependencies: app may not import adapters here. See AGENTS.md.",
      ],
    ],
    [
      "a ui component importing a feature",
      "src/components/ui/bad.tsx",
      'import { NoteForm } from "@/features/notes/components/note-form";\nexport const n = NoteForm;\n',
      [
        "boundaries/dependencies: ui may not import feature here. See AGENTS.md.",
      ],
    ],
    [
      "hard-coded copy in JSX",
      "src/app/bad/page.tsx",
      "export default function P() {\n  return <p>Hello</p>;\n}\n",
      ['react/jsx-no-literals: Strings not allowed in JSX files: "Hello"'],
    ],
  ])("rejects %s", async (_name, filePath, code, expected) => {
    expect(await errors(filePath, code)).toEqual(expected);
  });

  it.each([
    [
      "a route importing a feature's action",
      "src/app/ok/page.tsx",
      'import { createNoteAction } from "@/features/notes/actions";\nexport const c = createNoteAction;\n',
    ],
    [
      "queries.ts importing the deps root",
      "src/features/notes/queries.ts",
      'import { getDeps } from "@/deps";\nexport const d = getDeps;\n',
    ],
    [
      "service.ts importing the Db type",
      "src/features/notes/service.ts",
      'import type { Db } from "@/db/client";\nexport type D = Db;\n',
    ],
    [
      "deps.ts importing an adapter named after its vendor",
      "src/deps.ts",
      'import { stripeBilling } from "@/adapters/stripe-billing";\nexport const s = stripeBilling;\n',
    ],
    [
      "the client root importing a browser adapter",
      "src/app/providers.tsx",
      'import { createPostHogBrowserClient } from "@/adapters/posthog-browser";\nexport const c = createPostHogBrowserClient;\n',
    ],
    [
      "the tunnel route importing the tunnel adapter",
      "src/app/sentry-tunnel/route.ts",
      'export { POST } from "@/adapters/sentry-tunnel";\n',
    ],
    [
      "a feature component using a ui component",
      "src/features/notes/components/ok.tsx",
      'import { Button } from "@/components/ui/button";\nexport const B = Button;\n',
    ],
    [
      "translated copy in JSX",
      "src/app/ok/page.tsx",
      'import { useTranslations } from "next-intl";\nexport default function P() {\n  const t = useTranslations("Brand");\n  return <p className="x">{t("name")}</p>;\n}\n',
    ],
  ])("allows %s", async (_name, filePath, code) => {
    expect(await errors(filePath, code)).toEqual([]);
  });
});
