import type { Metadata } from "next";
import type { Lang } from "./i18n";

/** Public site origin for absolute URLs in metadata (set SITE_URL in production). */
export const SITE_URL = new URL(process.env.SITE_URL ?? "http://localhost:3000");

/** Canonical URL of a page (the site has one language). */
export function alternates(lang: Lang, path = ""): Metadata["alternates"] {
  return { canonical: `/${lang}${path}` };
}
