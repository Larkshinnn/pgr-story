"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LANGS, type Lang } from "@/lib/i18n";

const cls = (active: boolean) =>
  `rounded-md px-2 py-1 text-xs font-semibold tracking-wide transition-colors ${
    active ? "bg-accent-strong text-white" : "text-muted hover:text-text"
  }`;

/** ID | EN toggle that keeps the reader on the same page. */
export function LanguageSwitch({ lang, label }: { lang: Lang; label: string }) {
  const pathname = usePathname();
  const rest = pathname.replace(/^\/(id|en)(?=\/|$)/, "");
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-lg border border-border p-0.5">
      {LANGS.map((l) => (
        <Link key={l} href={`/${l}${rest}`} hrefLang={l} aria-current={l === lang ? "true" : undefined} className={cls(l === lang)}>
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

/** Static stand-in while the pathname is resolved: links to each language's home. */
export function LanguageSwitchFallback({ lang, label }: { lang: Lang; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-lg border border-border p-0.5">
      {LANGS.map((l) => (
        <Link key={l} href={`/${l}`} hrefLang={l} className={cls(l === lang)}>
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}
