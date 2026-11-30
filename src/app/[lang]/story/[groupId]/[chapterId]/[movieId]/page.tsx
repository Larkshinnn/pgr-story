import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReadTracker } from "@/components/last-read";
import { LoadError } from "@/components/load-error";
import { ReaderSettings } from "@/components/reader-settings";
import { StoryScript } from "@/components/story-script";
import { chapterMovies, getChapter, getGroup, getMovie, type Stage } from "@/lib/api";
import { getChapterMeta, getGroupNames, getMovieTranslation, getSpeakers, type ChapterMeta } from "@/lib/content";
import { getDict, isLang, type Dict, type Lang } from "@/lib/i18n";
import { localized, stageCode, stageText } from "@/lib/names";
import { alternates } from "@/lib/seo";
import { movieParams } from "@/lib/static-params";
import { flowUnits } from "@/lib/story/flow";
import { fingerprint, needsTranslation } from "@/lib/story/units";

type Props = PageProps<"/[lang]/story/[groupId]/[chapterId]/[movieId]">;

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  return movieParams(params.lang);
}

/** "1-3 Hitchhiker · Before battle" (the part only when the stage has both parts). */
function episodeLabel(lang: Lang, t: Dict, meta: ChapterMeta | null, stage: Stage, part: "before" | "after") {
  const name = stageText(lang, meta, stage.id, "name", stage.name).name;
  const code = stage.subName ? `${stageCode(stage.subName)} ` : "";
  const both = stage.before && stage.after;
  return `${code}${name}${both ? ` · ${part === "before" ? t.beforeBattle : t.afterBattle}` : ""}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, groupId, chapterId, movieId } = await params;
  if (!isLang(lang)) return {};
  const [r, meta] = await Promise.all([getChapter(groupId, chapterId), getChapterMeta(chapterId)]);
  const entry = r.ok ? chapterMovies(r.data.details).find((m) => m.movieId === movieId) : undefined;
  if (!r.ok || !entry) return {};
  const t = getDict(lang);
  const chapter = localized(lang, r.data.chapter.name, meta?.name).name;
  const episode = episodeLabel(lang, t, meta, entry.stage, entry.part);
  return {
    title: `${episode} — ${chapter}`,
    description: entry.stage.description || chapter,
    alternates: alternates(lang, `/story/${groupId}/${chapterId}/${movieId}`),
  };
}

export default function ReaderPage({ params }: Props) {
  return (
    <Suspense fallback={<ReaderSkeleton />}>
      <Reader params={params} />
    </Suspense>
  );
}

async function Reader({ params }: Pick<Props, "params">) {
  const { lang, groupId, chapterId, movieId } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  const [chapterRes, movieRes, meta, names, groupRes] = await Promise.all([
    getChapter(groupId, chapterId),
    getMovie(movieId),
    getChapterMeta(chapterId),
    getGroupNames(),
    getGroup(groupId),
  ]);
  if (!chapterRes.ok && chapterRes.notFound) notFound();
  if (!chapterRes.ok) {
    return (
      <div className="mx-auto max-w-[44rem] px-4 pt-8">
        <LoadError t={t} />
      </div>
    );
  }
  const data = chapterRes.data;
  if (String(data.group.id) !== groupId) notFound();
  const order = chapterMovies(data.details);
  const index = order.findIndex((m) => m.movieId === movieId);
  if (index < 0) notFound();

  const [translation, globalSpeakers] =
    lang === "id" ? await Promise.all([getMovieTranslation(movieId), getSpeakers()]) : [null, {}];

  const entry = order[index];
  const hasBoth = !!(entry.stage.before && entry.stage.after);
  const partLabel = entry.part === "before" ? t.beforeBattle : t.afterBattle;
  const stageName = stageText(lang, meta, entry.stage.id, "name", entry.stage.name);
  const chapterName = localized(lang, data.chapter.name, meta?.name);
  const groupName = localized(lang, data.group.name, names[groupId]);
  const base = `/${lang}/story/${groupId}/${chapterId}`;

  const prev = index > 0 ? { href: `${base}/${order[index - 1].movieId}`, label: episodeLabel(lang, t, meta, order[index - 1].stage, order[index - 1].part) } : null;
  const next =
    index < order.length - 1
      ? { href: `${base}/${order[index + 1].movieId}`, label: episodeLabel(lang, t, meta, order[index + 1].stage, order[index + 1].part) }
      : null;
  const chapters = groupRes.ok ? groupRes.data.chapters : [];
  const chapterIdx = chapters.findIndex((c) => String(c.id) === chapterId);
  const nextChapter = !next && chapterIdx >= 0 ? chapters[chapterIdx + 1] : undefined;
  const nextChapterMeta = nextChapter ? await getChapterMeta(nextChapter.id) : null;

  const blocks = movieRes.ok ? movieRes.data.blocks : [];
  const units = flowUnits(blocks).filter((u) => needsTranslation(u.en));
  // A line whose English changed upstream since it was translated falls back to English.
  const enByKey = new Map(units.map((u) => [u.key, u.en]));
  const lines = translation
    ? Object.fromEntries(
        Object.entries(translation.lines).filter(([k]) => {
          const src = translation.src?.[k];
          const en = enByKey.get(k);
          return !src || en === undefined || src === fingerprint(en);
        }),
      )
    : null;
  const missing = units.filter((u) => !lines || !(u.key in lines)).length;
  const notice =
    lang !== "id" || !units.length ? null : !translation ? t.notTranslated : missing > 0 ? t.partlyTranslatedNotice : null;

  const title = `${entry.stage.subName ? `${stageCode(entry.stage.subName)} ` : ""}${stageName.name}`;

  return (
    <div className="mx-auto max-w-[44rem] px-4">
      <ReadTracker
        lang={lang}
        entry={{ href: `${base}/${movieId}`, title: hasBoth ? `${title} · ${partLabel}` : title, context: `${groupName.name} › ${chapterName.name}` }}
      />

      <div className="sticky top-14 z-20 -mx-4 flex items-center gap-3 border-b border-border bg-bg/90 px-4 py-2 backdrop-blur">
        <Link href={base} className="flex min-w-0 items-center gap-1.5 text-sm text-muted hover:text-text" title={t.backToChapter}>
          <span aria-hidden="true">←</span>
          <span className="truncate">{chapterName.name}</span>
        </Link>
        <div className="ml-auto">
          <ReaderSettings
            allowOriginal={lang === "id"}
            labels={{
              settings: t.settings,
              fontSize: t.fontSize,
              fontFamily: t.fontFamily,
              showOriginal: t.showOriginal,
              theme: t.theme,
              dark: t.dark,
              light: t.light,
              close: t.close,
            }}
          />
        </div>
      </div>

      <header className="pb-6 pt-8">
        <p className="text-sm text-muted">
          {groupName.name} · {chapterName.name}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {stageName.original && (
          <p className="text-sm text-muted" lang="en">
            {stageName.original}
          </p>
        )}
        {hasBoth && (
          <span className="mt-3 inline-block rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-muted">
            {partLabel}
          </span>
        )}
      </header>

      {notice && (
        <p role="note" className="mb-6 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-muted">
          <span aria-hidden="true">ⓘ </span>
          {notice}
        </p>
      )}

      {!movieRes.ok ? (
        <LoadError t={t} />
      ) : blocks.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface p-5 text-muted">{t.emptyEpisode}</p>
      ) : (
        <StoryScript
          blocks={blocks}
          lang={lang}
          t={t}
          lines={lines}
          speakers={{ ...globalSpeakers, ...(translation?.speakers ?? {}) }}
        />
      )}

      <div className="mt-12 flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-muted">
        <span className="h-px flex-1 bg-border" />
        {t.endOfEpisode}
        <span className="h-px flex-1 bg-border" />
      </div>

      <nav className="mt-6 grid gap-3 sm:grid-cols-2" aria-label={t.episodes}>
        {prev ? (
          <Link href={prev.href} className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent">
            <div className="text-xs text-muted">← {t.prevEpisode}</div>
            <div className="mt-1 font-medium leading-snug">{prev.label}</div>
          </Link>
        ) : (
          <span className="hidden sm:block" />
        )}
        {next ? (
          <Link href={next.href} className="rounded-xl border border-border bg-surface p-4 text-right transition-colors hover:border-accent">
            <div className="text-xs text-muted">{t.nextEpisode} →</div>
            <div className="mt-1 font-medium leading-snug">{next.label}</div>
          </Link>
        ) : nextChapter ? (
          <Link
            href={`/${lang}/story/${groupId}/${nextChapter.id}`}
            className="rounded-xl border border-border bg-surface p-4 text-right transition-colors hover:border-accent"
          >
            <div className="text-xs text-muted">{t.nextChapter} →</div>
            <div className="mt-1 font-medium leading-snug">{localized(lang, nextChapter.name, nextChapterMeta?.name).name}</div>
          </Link>
        ) : (
          <Link href={base} className="rounded-xl border border-border bg-surface p-4 text-right transition-colors hover:border-accent">
            <div className="text-xs text-muted">{t.backToChapter} →</div>
            <div className="mt-1 font-medium leading-snug">{chapterName.name}</div>
          </Link>
        )}
      </nav>
    </div>
  );
}

function ReaderSkeleton() {
  return (
    <div className="mx-auto max-w-[44rem] space-y-5 px-4 pt-8" aria-hidden="true">
      <div className="h-4 w-48 animate-pulse rounded bg-surface-2" />
      <div className="h-8 w-72 animate-pulse rounded-lg bg-surface-2" />
      <div className="aspect-video animate-pulse rounded-xl bg-surface" />
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded bg-surface" />
      ))}
    </div>
  );
}
