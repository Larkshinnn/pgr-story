/**
 * Params for prerendering at build time.
 *
 * A child segment only receives parent params from a *layout's* generateStaticParams, so
 * each page generates the full set of segments above it. Pages not listed here still
 * render on demand (from the same cached data) and are cached after the first visit.
 */
import { chapterMovies, getChapter, getGroup, getGroups } from "./api.ts";
import { getManifest } from "./content.ts";

/** Prerender everything only in full builds; `PRERENDER=minimal` keeps test builds fast. */
export const MINIMAL_PRERENDER = process.env.PRERENDER === "minimal";

/** Map with at most `limit` calls in flight, so a build doesn't flood the API. */
async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export async function groupParams(): Promise<{ groupId: string }[]> {
  const r = await getGroups();
  const ids = r.ok ? r.data.map((g) => ({ groupId: String(g.id) })) : [];
  return ids.length ? ids : [{ groupId: "1" }];
}

export async function chapterParams(): Promise<{ groupId: string; chapterId: string }[]> {
  const groups = await groupParams();
  const lists = await pool(groups, 4, async ({ groupId }) => {
    const r = await getGroup(groupId);
    return r.ok ? r.data.chapters.map((c) => ({ groupId, chapterId: String(c.id) })) : [];
  });
  const all = lists.flat();
  if (!all.length) return [{ groupId: "1", chapterId: "1000" }];
  return MINIMAL_PRERENDER ? all.slice(0, 1) : all;
}

/** Translated episodes (Indonesian) plus the very first episode, so the route is never empty. */
export async function movieParams(lang: string): Promise<{ groupId: string; chapterId: string; movieId: string }[]> {
  const [chapters, manifest] = await Promise.all([chapterParams(), getManifest()]);
  const translated = new Set(manifest.movies);
  const first = chapters[0];
  const wanted = lang === "id" && !MINIMAL_PRERENDER ? chapters : [first];
  const lists = await pool(wanted, 4, async ({ groupId, chapterId }) => {
    const r = await getChapter(groupId, chapterId);
    const movies = r.ok ? chapterMovies(r.data.details).map((m) => m.movieId) : [];
    return movies
      .filter((movieId, i) => (i === 0 && chapterId === first.chapterId) || translated.has(movieId))
      .map((movieId) => ({ groupId, chapterId, movieId }));
  });
  const out = lists.flat();
  return out.length ? out : [{ ...first, movieId: "zx00001ba" }];
}
