import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GameImage } from "@/components/game-image";
import { ContinueReading } from "@/components/last-read";
import { LoadError } from "@/components/load-error";
import { ProgressBar } from "@/components/progress";
import { RoadmapTimeline } from "@/components/roadmap-timeline";
import { getGroups, getRoadmap } from "@/lib/api";
import { getGroupNames, getManifest } from "@/lib/content";
import { getDict, isLang } from "@/lib/i18n";
import { localized } from "@/lib/names";
import { alternates } from "@/lib/seo";
import { seqQuery } from "@/lib/sequence";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { alternates: alternates(lang) } : {};
}

export default function HomePage({ params }: PageProps<"/[lang]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Home params={params} />
    </Suspense>
  );
}

async function Home({ params }: Pick<PageProps<"/[lang]">, "params">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [groups, names, manifest, roadmap] = await Promise.all([getGroups(), getGroupNames(), getManifest(), getRoadmap()]);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:pt-14">
      <section className="mb-10 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.siteName}</h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">{t.tagline}</p>
      </section>

      <ContinueReading lang={lang} label={t.continueReading} />

      {roadmap.length > 0 && (
        <RoadmapTimeline
          labels={{
            title: t.readingOrder,
            expand: t.roadmapExpand,
            collapse: t.roadmapCollapse,
            notTranslated: t.englishOnly,
          }}
          items={roadmap.flatMap((step, i) =>
            step.chapters.map((c) => ({
              key: `${i}-${c.id}`,
              href: c.translated ? `/${lang}/story/${c.groupId}/${c.id}${seqQuery("roadmap")}` : null,
              category: c.groupName,
              code: c.code,
              title: c.title,
              background: c.background,
            })),
          )}
        />
      )}

      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">{t.categories}</h2>
      {!groups.ok ? (
        <LoadError t={t} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.data.map((g, i) => {
            const { name, original } = localized(lang, g.name, names[String(g.id)]);
            const p = manifest.groups[String(g.id)];
            return (
              <li key={g.id} className="flex">
                <Link
                  href={`/${lang}/story/${g.id}`}
                  className="group flex w-full flex-col overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-accent"
                >
                  <GameImage
                    path={g.background}
                    alt=""
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 340px"
                    preload={i < 3}
                    className="transition-opacity group-hover:opacity-90"
                  />
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div>
                      <h3 className="font-semibold leading-snug">{name}</h3>
                      {original && (
                        <p className="text-xs text-muted" lang="en">
                          {original}
                        </p>
                      )}
                    </div>
                    {lang === "id" && p && p.total > 0 && (
                      <ProgressBar translated={p.translated} total={p.total} label={t.translated} />
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-14" aria-hidden="true">
      <div className="mb-10 h-10 w-64 animate-pulse rounded-lg bg-surface-2" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-surface" />
        ))}
      </div>
    </div>
  );
}
