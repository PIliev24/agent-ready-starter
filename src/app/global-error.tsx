"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { captureRenderError } from "@/adapters/sentry-browser";

/**
 * Replaces the root layout, so no translations are loaded here. It shows an
 * icon only, so there is no copy to translate.
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => captureRenderError(error), [error]);
  return (
    <html lang="en">
      <body>
        <main style={{ padding: 24 }}>
          <TriangleAlert aria-hidden size={48} />
        </main>
      </body>
    </html>
  );
}
