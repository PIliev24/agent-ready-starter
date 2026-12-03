# Mobile app with Expo

These are notes for adding an iOS and Android app to a project built from this template. The template does not ship a mobile app. The web app stays the backend, and the mobile app calls its API.

## Same stack, mobile pieces

Each web piece has a mobile counterpart. The server side does not change.

| Web                             | Mobile                                                                   | Notes                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Next.js App Router              | Expo with Expo Router                                                    | File-based routes, like the web app.                                                                                                 |
| Tailwind and shadcn             | NativeWind                                                               | Copy the tokens from `DESIGN.md`. shadcn components do not run on React Native.                                                      |
| next-intl and `messages/*.json` | `use-intl` with the same message files                                   | `use-intl` is the core of next-intl and runs outside Next.js.                                                                        |
| Better Auth                     | `@better-auth/expo`                                                      | Add the `expo()` plugin on the server and `expoClient` with `expo-secure-store` in the app. Add the app scheme to `trustedOrigins`.  |
| Drizzle on Neon                 | The web app's API                                                        | The app never connects to the database. Share the Zod schemas for request and response bodies.                                       |
| Stripe                          | Stripe for physical goods and services, store purchases for digital ones | Apple and Google require their own in-app purchase for most digital goods. Check the current store rules before you sell in the app. |
| Storage port with R2            | The same port, through presigned upload URLs from the API                | The app never holds R2 keys.                                                                                                         |
| OpenRouter                      | The web app's API                                                        | Never ship a model key in the app.                                                                                                   |
| PostHog                         | `posthog-react-native`                                                   | Use the same project key and the same event names.                                                                                   |
| Sentry                          | `@sentry/react-native`                                                   | Upload source maps in the EAS build.                                                                                                 |
| Web push module                 | `expo-notifications`                                                     | See push notifications below.                                                                                                        |
| Healthchecks, Renovate          | No change                                                                | Renovate also updates the Expo app's dependencies.                                                                                   |

Start the app in its own folder with `npx create-expo-app@latest`. Move to a pnpm workspace only when the web app and the mobile app share code.

## Build and release with EAS

EAS is Expo's build and submit service.

- Keep three build profiles in `eas.json`: `development` with the dev client, `preview` for internal testers, and `production`.
- Set `"appVersionSource": "remote"` and `"autoIncrement": true` on `production`, so EAS owns build numbers.
- Put build-time values in EAS environment variables with `eas env:create`. Anything named `EXPO_PUBLIC_*` ships inside the app and is public.
- Keep store credentials out of git. That includes the App Store Connect API key (`.p8`) and the Google Play service account JSON. Put them in a git-ignored `secrets/` folder or upload them with `eas credentials`.
- Run builds from CI with `expo/expo-github-action` and an `EXPO_TOKEN` repo secret. Release with `eas build` and `eas submit`. Ship JavaScript-only fixes with `eas update`.

## Push notifications

1. Install `expo-notifications` and ask for permission after the user does something that makes a notification useful, not at first launch.
2. Send the Expo push token to the API and store it with the user.
3. Send pushes from the server through the Expo push service. Read the push receipts and delete tokens that come back as `DeviceNotRegistered`.
4. Upload an APNs key from the Apple Developer account and FCM v1 credentials from Firebase with `eas credentials`.

## Store accounts

Start these early, because each one waits on someone else.

- Apple Developer Program. Enrolling as an organization needs a D-U-N-S number, which can take days.
- Google Play Console. New personal accounts must run a closed test with a set number of testers for a set number of days before the first production release. Check the current numbers in the Play Console.
- In the EU, both stores ask you to declare trader status under the Digital Services Act before the app is listed.

## Costs

Store fees and EAS plans are in the mobile part of [the cost table](costs.md).
