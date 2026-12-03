import { initServerSentry } from "@/adapters/sentry-server";

export function register() {
  initServerSentry();
}

export { onRequestError } from "@/adapters/sentry-server";
