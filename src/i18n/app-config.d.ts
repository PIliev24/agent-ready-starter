import type { brand } from "@/lib/brand";
import type messages from "../../messages/en.json";

declare module "next-intl" {
  interface AppConfig {
    Locale: typeof brand.locale;
    Messages: typeof messages;
  }
}
