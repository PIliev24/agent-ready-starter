import { getRequestConfig } from "next-intl/server";
import { brand } from "@/lib/brand";

export default getRequestConfig(async () => ({
  locale: brand.locale,
  timeZone: brand.timeZone,
  messages: (await import(`../../messages/${brand.locale}.json`)).default,
}));
