/**
 * Params for prerendering at build time.
 *
 * A child segment only receives parent params from a *layout's* generateStaticParams, so
 * each page generates the full set of segments above it. Only translated chapters get
 * pages; the others are listed as not translated yet.
 */
import { chapterMovies, getChapter, getGroup, getGroups } from "./api.ts";

/** Prerender everything only in full builds; `PRERENDER=minimal` keeps test builds fast. */
export const MINIMAL_PRERENDER = process.env.PRERENDER === "minimal";

export async function groupParams(): Promise<{ groupId: string }[]> {
  const r = await getGroups();
  const ids = r.ok ? r.data.map((g) => ({ groupId: String(g.id) })) : [];
  return ids.length ? ids : [{ groupId: "1" }];
}

export async function chapterParams(): Promise<{ groupId: string; chapterId: string }[]> {
  const groups = await groupParams();
  const out: { groupId: string; chapterId: string }[] = [];
  for (const { groupId } of groups) {
    const r = await getGroup(groupId);
    if (!r.ok) continue;
    for (const c of r.data.chapters) if (c.translated) out.push({ groupId, chapterId: String(c.id) });
  }
  if (!out.length) return [];
  return MINIMAL_PRERENDER ? out.slice(0, 1) : out;
}

export async function movieParams(): Promise<{ groupId: string; chapterId: string; movieId: string }[]> {
  const chapters = await chapterParams();
  const out: { groupId: string; chapterId: string; movieId: string }[] = [];
  for (const { groupId, chapterId } of chapters) {
    const r = await getChapter(groupId, chapterId);
    if (!r.ok) continue;
    for (const m of chapterMovies(r.data.details)) out.push({ groupId, chapterId, movieId: m.movieId });
  }
  return MINIMAL_PRERENDER ? out.slice(0, 1) : out;
}
