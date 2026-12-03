import "server-only";
import { headers } from "next/headers";
import { clientIpFrom } from "@/lib/rate-limit";

/** The caller's IP from the platform proxy. Call it inside a request. */
export async function readClientIp(): Promise<string | null> {
  return clientIpFrom(await headers());
}
