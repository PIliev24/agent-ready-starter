// Forwards only the envelope, not the browser's headers, so Sentry never
// sees the visitor's IP or cookies.
export { POST } from "@sentry/nextjs/tunnel";
