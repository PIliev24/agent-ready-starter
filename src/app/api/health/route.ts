import { healthResponse } from "@/features/health/queries";

export const dynamic = "force-dynamic";

export function GET(): Promise<Response> {
  return healthResponse();
}
