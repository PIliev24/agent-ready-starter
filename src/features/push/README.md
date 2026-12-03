# Web push (optional module)

Lets a signed-in user turn on browser notifications and send themselves a test
push from `/account`. It runs on the log adapter until the three VAPID keys are
set (`pnpm dlx web-push generate-vapid-keys`).

## Delete it

1. Remove `src/features/push/`, `src/ports/push.ts`, `src/adapters/web-push.ts`,
   `src/adapters/log-push.ts`, `src/db/schema/push.ts` and `public/sw.js`.
2. Remove the `push` lines from `src/deps.ts`, `src/db/schema.ts`,
   `src/app/account/page.tsx`, `features.json` and the `Push` namespace in
   `messages/en.json`.
3. Remove `web-push` and `@types/web-push` from `package.json`, and the
   `VAPID_*` lines from `.env.example` and `src/lib/env.ts`.
4. Run `pnpm db:generate` to drop the `push_subscriptions` table, then `pnpm check`.
