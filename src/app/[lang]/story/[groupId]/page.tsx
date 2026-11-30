import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ElementType } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GameImage } from "@/components/game-image";
import { LoadError } from "@/components/load-error";
import { StatusBadge } from "@/components/progress";
import { getGroup } from "@/lib/api";
import { getChapterMeta, getGroupNames, getManifest } from "@/lib/content";
import { getDict, isLang } from "@/lib/i18n";
import { localized } from "@/lib/names";
import { alternates } from "@/lib/seo";
import { groupParams } from "@/lib/static-params";

type Props = PageProps<"/[lang]/story/[groupId]">;

export async function generateStaticParams() {
  return groupParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, groupId } = await params;
  if (!isLang(lang)) return {};
  const [r, names] = await Promise.all([getGroup(groupId), getGroupNames()]);
  if (!r.ok) return {};
  return { title: localized(lang, r.data.group.name, names[groupId]).name, alternates: alternates(lang, `/story/${groupId}`) };
}

export default function GroupPage({ params }: Props) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Group params={params} />
    </Suspense>
  );
}

async function Group({ params }: Pick<Props, "params">) {
  const { lang, groupId } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [r, names, manifest] = await Promise.all([getGroup(groupId), getGroupNames(), getManifest()]);
  if (!r.ok && r.notFound) notFound();
  if (!r.ok) {
    return (
      <div className="mx-auto max-w-5xl px-4 pt-8">
        <Breadcrumbs items={[{ href: `/${lang}`, label: t.home }, { label: "…" }]} />
        <LoadError t={t} />
      </div>
    );
  }
  const data = r.data;
  const metas = await Promise.all(data.chapters.map((c) => getChapterMeta(c.id)));
  const groupName = localized(lang, data.group.name, names[groupId]);
  const count = data.chapters.length;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8">
      <Breadcrumbs items={[{ href: `/${lang}`, label: t.home }, { label: groupName.name }]} />
      <header className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{groupName.name}</h1>
          {groupName.original && (
            <p className="text-sm text-muted" lang="en">
              {groupName.original}
            </p>
          )}
        </div>
        <p className="text-sm text-muted">
          {count} {count === 1 ? t.chapterOne : t.chapters}
        </p>
      </header>

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {data.chapters.map((c, i) => {
          const { name, original } = localized(lang, c.name, metas[i]?.name);
          const p = manifest.chapters[String(c.id)];
          // Chapters without an Indonesian translation are listed but cannot be opened yet.
          const Wrap = (c.translated ? Link : "div") as ElementType;
          return (
            <li key={c.id}>
              <Wrap
                href={c.translated ? `/${lang}/story/${groupId}/${c.id}` : undefined}
                className={`flex items-center gap-4 p-3 sm:p-4 ${c.translated ? "transition-colors hover:bg-surface-2" : "opacity-60"}`}
              >
                <GameImage
                  path={c.background}
                  alt=""
                  sizes="128px"
                  preload={i < 2}
                  className="w-24 shrink-0 rounded-lg sm:w-32"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="font-medium leading-snug">{name}</h2>
                  {!c.translated && <p className="mt-1 text-xs text-muted">{t.englishOnly}</p>}
                  {original && (
                    <p className="truncate text-xs text-muted" lang="en">
                      {original}
                    </p>
                  )}
                  {lang === "id" && p && (p.total > 0 || p.summary) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {p.total > 0 && <StatusBadge translated={p.translated} total={p.total} t={t} />}
                      {p.summary && (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                          <span aria-hidden="true">✎ </span>
                          {t.summary}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <span aria-hidden="true" className="text-muted">
                  →
                </span>
              </Wrap>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 pt-8" aria-hidden="true">
      <div className="h-4 w-40 animate-pulse rounded bg-surface-2" />
      <div className="mb-6 h-9 w-72 animate-pulse rounded-lg bg-surface-2" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-xl bg-surface" />
      ))}
    </div>
  );
}
