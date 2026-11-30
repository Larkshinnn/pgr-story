import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GameImage } from "@/components/game-image";
import { LoadError } from "@/components/load-error";
import { StatusBadge } from "@/components/progress";
import { SummaryPanel } from "@/components/summary-panel";
import { getChapter } from "@/lib/api";
import { getChapterMeta, getGroupNames, getManifest, getSummary } from "@/lib/content";
import { getDict, isLang } from "@/lib/i18n";
import { localized, stageCode, stageText } from "@/lib/names";
import { alternates } from "@/lib/seo";
import { chapterParams } from "@/lib/static-params";

type Props = PageProps<"/[lang]/story/[groupId]/[chapterId]">;

export async function generateStaticParams() {
  return chapterParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, groupId, chapterId } = await params;
  if (!isLang(lang)) return {};
  const [r, meta, summary] = await Promise.all([getChapter(groupId, chapterId), getChapterMeta(chapterId), getSummary(chapterId)]);
  if (!r.ok) return {};
  return {
    title: localized(lang, r.data.chapter.name, meta?.name).name,
    description: summary?.[lang]?.tldr,
    alternates: alternates(lang, `/story/${groupId}/${chapterId}`),
  };
}

export default function ChapterPage({ params }: Props) {
  return (
    <Suspense fallback={<ChapterSkeleton />}>
      <ChapterView params={params} />
    </Suspense>
  );
}

async function ChapterView({ params }: Pick<Props, "params">) {
  const { lang, groupId, chapterId } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [r, meta, summary, names, manifest] = await Promise.all([
    getChapter(groupId, chapterId),
    getChapterMeta(chapterId),
    getSummary(chapterId),
    getGroupNames(),
    getManifest(),
  ]);
  if (!r.ok && r.notFound) notFound();
  if (!r.ok) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <Breadcrumbs items={[{ href: `/${lang}`, label: t.home }, { href: `/${lang}/story/${groupId}`, label: "…" }]} />
        <LoadError t={t} />
      </div>
    );
  }
  const data = r.data;
  if (String(data.group.id) !== groupId) notFound();

  const translated = new Set(manifest.movies);
  const empty = new Set(manifest.empty);
  const groupName = localized(lang, data.group.name, names[groupId]);
  const title = localized(lang, data.chapter.name, meta?.name);
  const base = `/${lang}/story/${groupId}/${chapterId}`;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8">
      <Breadcrumbs
        items={[
          { href: `/${lang}`, label: t.home },
          { href: `/${lang}/story/${groupId}`, label: groupName.name },
          { label: title.name },
        ]}
      />

      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border">
        <GameImage path={data.chapter.background} alt="" ratio="21 / 9" preload sizes="(max-width: 768px) 100vw, 768px" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title.name}</h1>
          {title.original && (
            <p className="text-sm text-white/75" lang="en">
              {title.original}
            </p>
          )}
        </div>
      </header>

      <SummaryPanel summary={summary?.[lang] ?? null} t={t} />

      <h2 className="mb-3 mt-10 text-sm font-semibold uppercase tracking-wider text-muted">{t.episodes}</h2>
      <ol className="space-y-3">
        {data.details.map((st) => {
          const name = stageText(lang, meta, st.id, "name", st.name);
          const desc = stageText(lang, meta, st.id, "description", st.description ?? "");
          const parts = (["before", "after"] as const).filter((p) => st[p]);
          const withText = parts.filter((p) => !empty.has(st[p]!));
          const done = withText.filter((p) => translated.has(st[p]!)).length;
          const descIsEnglish = lang === "id" && !!desc.name && !meta?.stages?.[String(st.id)]?.description;
          // The first link stretches over the whole card (::after overlay), so clicking anywhere opens it.
          // Other links sit above the overlay (relative z-10) and stay clickable on their own.
          const clickable = parts.length > 0;
          return (
            <li
              key={st.id}
              className={`relative rounded-xl border border-border bg-surface p-4 transition-colors ${
                clickable ? "cursor-pointer hover:border-accent/60 hover:bg-surface-2/40" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-medium leading-snug">
                    {st.subName && <span className="mr-2 text-sm tabular-nums text-muted">{stageCode(st.subName)}</span>}
                    {name.name}
                  </h3>
                  {name.original && (
                    <p className="text-xs text-muted" lang="en">
                      {name.original}
                    </p>
                  )}
                </div>
                {lang === "id" && withText.length > 0 && <StatusBadge translated={done} total={withText.length} t={t} />}
              </div>
              {desc.name && (
                <p className="mt-2 text-sm italic leading-relaxed text-muted" lang={descIsEnglish ? "en" : undefined}>
                  {desc.name}
                </p>
              )}
              {parts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {parts.map((p, i) => (
                    <Link
                      key={p}
                      href={`${base}/${st[p]}`}
                      className={`rounded-lg border border-border px-3 py-1.5 text-sm transition-colors hover:border-accent hover:text-accent ${
                        i === 0 ? "after:absolute after:inset-0 after:rounded-xl after:content-['']" : "relative z-10"
                      }`}
                    >
                      {parts.length === 1 ? t.read : p === "before" ? t.beforeBattle : t.afterBattle}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ChapterSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 pt-8" aria-hidden="true">
      <div className="h-4 w-56 animate-pulse rounded bg-surface-2" />
      <div className="aspect-[21/9] animate-pulse rounded-2xl bg-surface" />
      <div className="h-40 animate-pulse rounded-xl bg-surface" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-surface" />
      ))}
    </div>
  );
}
