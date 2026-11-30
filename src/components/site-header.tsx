import Link from "next/link";
import { Suspense } from "react";
import { getDict, type Lang } from "@/lib/i18n";
import { LanguageSwitch, LanguageSwitchFallback } from "./language-switch";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Link href={`/${lang}`} className="flex items-center gap-2 font-semibold tracking-tight">
          <Logo />
          <span>{t.siteName}</span>
        </Link>
        <nav className="ml-auto flex items-center gap-2">
          <Link href={`/${lang}/about`} className="hidden rounded-md px-2 py-1 text-sm text-muted hover:text-text sm:block">
            {t.about}
          </Link>
          <Suspense fallback={<LanguageSwitchFallback lang={lang} label={t.language} />}>
            <LanguageSwitch lang={lang} label={t.language} />
          </Suspense>
          <ThemeToggle label={t.toggleTheme} />
        </nav>
      </div>
    </header>
  );
}
