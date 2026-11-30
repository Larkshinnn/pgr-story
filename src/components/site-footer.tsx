import Link from "next/link";
import { getDict, type Lang } from "@/lib/i18n";

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 text-xs leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl">{t.disclaimer}</p>
        <p className="flex gap-4">
          <Link href={`/${lang}/about`} className="hover:text-text">{t.about}</Link>
          <a href="https://huaxu.app" target="_blank" rel="noreferrer" className="hover:text-text">{t.dataSource}</a>
        </p>
      </div>
    </footer>
  );
}
