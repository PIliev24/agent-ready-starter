import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

const featurePublic = [
  "actions.ts",
  "queries.ts",
  "schema.ts",
  "components/**",
  "hooks/**",
];

const vendorSdks = {
  patterns: [
    {
      // Anchored: a gitignore-style "posthog-*" also matches "@/adapters/posthog-server".
      regex:
        "^(posthog-|@sentry/|@neondatabase/|drizzle-orm/neon-|drizzle-orm/node-postgres$|pg$|stripe$|resend$|web-push$|aws4fetch$|@vercel/blob|better-auth)",
      message: "Vendor SDKs live in src/adapters/ or src/db/client.ts only.",
    },
  ],
};

const shared = {
  patterns: [
    ...vendorSdks.patterns,
    { regex: "^cn$", message: "Import cn from @/lib/utils." },
  ],
};

const serviceBans = {
  patterns: [
    ...shared.patterns,
    {
      group: [
        "next",
        "next/*",
        "next-intl",
        "next-intl/*",
        "react",
        "react-dom",
        "react/*",
      ],
      message: "service.ts is pure: no framework imports.",
    },
    {
      group: ["@/deps", "@/adapters/*", "@/lib/env"],
      message: "service.ts is pure: take deps as the first argument.",
    },
  ],
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.ts"],
    plugins: { boundaries },
    settings: {
      "import/resolver": { typescript: { alwaysTryTypes: true } },
      "boundaries/include": ["src/**/*"],
      "boundaries/elements": [
        { type: "app", pattern: "src/app", partialMatch: false },
        {
          type: "feature",
          pattern: "src/features/*",
          capture: ["feature"],
          partialMatch: false,
        },
        { type: "ports", pattern: "src/ports", partialMatch: false },
        { type: "adapters", pattern: "src/adapters", partialMatch: false },
        { type: "db", pattern: "src/db", partialMatch: false },
        { type: "lib", pattern: "src/lib", partialMatch: false },
        { type: "ui", pattern: "src/components", partialMatch: false },
        { type: "i18n", pattern: "src/i18n", partialMatch: false },
        { type: "root", pattern: "src", partialMatch: false },
      ],
      "boundaries/files": [
        { category: "service", pattern: "src/features/*/service.ts" },
        {
          category: "server-entry",
          pattern: ["src/features/*/actions.ts", "src/features/*/queries.ts"],
        },
        {
          category: "client",
          pattern: ["src/features/*/components/**", "src/features/*/hooks/**"],
        },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          message:
            "{{ from.element.type }} may not import {{ to.element.type }} here. See AGENTS.md.",
          policies: [
            { allow: { to: { module: { origin: ["external", "core"] } } } },
            { allow: { dependency: { relationship: { to: "internal" } } } },
            {
              from: { element: { type: "app" } },
              allow: [
                {
                  to: {
                    element: {
                      type: "feature",
                      fileInternalPath: featurePublic,
                    },
                  },
                },
                { to: { element: { types: ["lib", "ui"] } } },
              ],
            },
            {
              from: {
                element: { type: "app", fileInternalPath: "providers.tsx" },
              },
              allow: [
                {
                  to: {
                    element: {
                      type: "adapters",
                      fileInternalPath: "*-browser.ts",
                    },
                  },
                },
                { to: { element: { type: "ports" } } },
              ],
            },
            {
              from: { element: { type: "feature" } },
              allow: [
                { to: { element: { types: ["ports", "lib", "ui"] } } },
                {
                  to: {
                    element: { type: "db", fileInternalPath: "schema.ts" },
                  },
                },
                {
                  to: {
                    element: { type: "db", fileInternalPath: "client.ts" },
                  },
                  dependency: { kind: "type" },
                },
              ],
            },
            {
              from: { file: { categories: "server-entry" } },
              allow: {
                to: { element: { type: "root", fileInternalPath: "deps.ts" } },
              },
            },
            {
              from: { element: { type: "ports" } },
              allow: {
                to: { element: { type: "lib" } },
                dependency: { kind: "type" },
              },
            },
            {
              from: { element: { types: ["ui", "i18n"] } },
              allow: { to: { element: { type: "lib" } } },
            },
            {
              from: { element: { type: "adapters" } },
              allow: { to: { element: { types: ["ports", "lib"] } } },
            },
            {
              from: { element: { type: "root", fileInternalPath: "deps.ts" } },
              allow: [
                { to: { element: { types: ["adapters", "lib", "ports"] } } },
                { to: { element: { type: "db" } } },
              ],
            },
            {
              from: {
                element: {
                  type: "root",
                  fileInternalPath: [
                    "instrumentation.ts",
                    "instrumentation-client.ts",
                  ],
                },
              },
              allow: {
                to: {
                  element: {
                    type: "adapters",
                    fileInternalPath: "sentry-*.ts",
                  },
                },
              },
            },
            {
              from: {
                element: {
                  type: "app",
                  fileInternalPath: ["error.tsx", "global-error.tsx"],
                },
              },
              allow: {
                to: {
                  element: {
                    type: "adapters",
                    fileInternalPath: "sentry-browser.ts",
                  },
                },
              },
            },
            {
              from: {
                element: {
                  type: "app",
                  fileInternalPath: "sentry-tunnel/route.ts",
                },
              },
              allow: {
                to: {
                  element: {
                    type: "adapters",
                    fileInternalPath: "sentry-tunnel.ts",
                  },
                },
              },
            },
            {
              from: { element: { type: "db" } },
              allow: { to: { element: { type: "db" } } },
            },
            {
              from: { file: { categories: "service" } },
              disallow: {
                to: [
                  { element: { type: "adapters" } },
                  { element: { type: "root", fileInternalPath: "deps.ts" } },
                  { element: { type: "db", fileInternalPath: "client.ts" } },
                ],
                dependency: { kind: "value" },
              },
              message: "service.ts is pure: take deps as the first argument.",
            },
            {
              from: { file: { categories: "client" } },
              disallow: [
                {
                  to: [
                    { element: { type: "root", fileInternalPath: "deps.ts" } },
                    { element: { type: "db" } },
                  ],
                },
                {
                  to: { element: { type: "lib", fileInternalPath: "env.ts" } },
                },
              ],
              message:
                "Client code (components/, hooks/) may not import server-only modules.",
            },
          ],
        },
      ],
      "no-restricted-imports": ["error", shared],
    },
  },
  {
    files: ["src/lib/utils.ts"],
    rules: { "no-restricted-imports": ["error", vendorSdks] },
  },
  {
    // Copy lives in messages/<locale>.json, so a rebrand or a new locale never edits components.
    files: ["src/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        { noStrings: true, ignoreProps: true },
      ],
    },
  },
  {
    files: ["src/adapters/**", "src/db/client.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["src/features/*/service.ts"],
    rules: { "no-restricted-imports": ["error", serviceBans] },
  },
  globalIgnores([
    ".next/**",
    ".vercel/**",
    "out/**",
    "build/**",
    "test-results/**",
    "test-results-remote/**",
    "playwright-report/**",
    "next-env.d.ts",
    ".claude/worktrees/**",
    "infra/**",
    "docs/changes/**",
    "public/sw.js",
  ]),
]);
