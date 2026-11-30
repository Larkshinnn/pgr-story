/**
 * Server-side access to the huaxu story API (English source text and structure).
 *
 * Every getter returns a Loaded<T>: either the data, or a failure that says whether the
 * thing doesn't exist (404/400 → show "not found") or couldn't be loaded right now
 * (5xx, timeout, network → show the load-error message). Data is cached for a day;
 * failures only for minutes, so a flaky upstream doesn't pin an error page.
 */
import { cacheLife, cacheTag } from "next/cache";
import { buildFlow, type Block } from "./story/flow.ts";
import type { RawAction } from "./story/units.ts";

const BASE = (process.env.HUAXU_API_BASE ?? "https://api.huaxu.app/servers/ap").replace(/\/$/, "");
const KEY = process.env.HUAXU_API_KEY ?? "";
const TIMEOUT_MS = 10_000;

export type Loaded<T> = { ok: true; data: T } | { ok: false; notFound: boolean };

export interface Group {
  id: number;
  name: string;
  background: string;
}

export interface Chapter {
  id: number;
  name: string;
  background: string;
}

export interface Stage {
  id: number;
  name: string;
  subName?: string;
  description?: string;
  before: string | null;
  after: string | null;
}

export interface MovieData {
  id: string;
  blocks: Block[];
}

const NOT_FOUND = { ok: false, notFound: true } as const;
const UNAVAILABLE = { ok: false, notFound: false } as const;

/** Temporary diagnostics: shows in the Vercel runtime logs when the upstream API fails. */
function logFailure(path: string, detail: string) {
  console.error(`[huaxu] ${path} failed: ${detail}`);
}

async function fetchData<T>(path: string): Promise<Loaded<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (KEY) headers.Authorization = `Bearer ${KEY}`;
  try {
    const res = await fetch(`${BASE}${path}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404 || res.status === 400) return NOT_FOUND;
    if (!res.ok) {
      const snippet = (await res.text()).slice(0, 200).replace(/\s+/g, " ");
      logFailure(path, `HTTP ${res.status} server=${res.headers.get("server") ?? "-"} cf-ray=${res.headers.get("cf-ray") ?? "-"} body="${snippet}"`);
      return UNAVAILABLE;
    }
    const body = (await res.json()) as { status?: string; data?: T };
    if (body.status === "success" && body.data) return { ok: true, data: body.data };
    logFailure(path, `unexpected body status=${body.status ?? "-"} hasData=${Boolean(body.data)}`);
    return UNAVAILABLE;
  } catch (e) {
    const reason = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    logFailure(path, `exception ${reason}`);
    return UNAVAILABLE;
  }
}

function lifetime(r: Loaded<unknown>) {
  if (r.ok) cacheLife("days");
  else if (r.notFound) cacheLife("hours");
  else cacheLife("minutes");
}

const isNum = (v: string) => /^\d{1,12}$/.test(v);

export async function getGroups(): Promise<Loaded<Group[]>> {
  "use cache";
  cacheTag("huaxu", "groups");
  const r = await fetchData<{ groups: Group[] }>("/movies");
  lifetime(r);
  return r.ok ? { ok: true, data: r.data.groups ?? [] } : r;
}

export async function getGroup(groupId: string): Promise<Loaded<{ group: Group; chapters: Chapter[] }>> {
  "use cache";
  cacheTag("huaxu", `group-${groupId}`);
  const r = isNum(groupId) ? await fetchData<{ group: Group; chapters: Chapter[] }>(`/movies/${groupId}`) : NOT_FOUND;
  lifetime(r);
  return r.ok ? { ok: true, data: { group: r.data.group, chapters: r.data.chapters ?? [] } } : r;
}

export async function getChapter(
  groupId: string,
  chapterId: string,
): Promise<Loaded<{ group: Group; chapter: Chapter; details: Stage[] }>> {
  "use cache";
  cacheTag("huaxu", `chapter-${chapterId}`);
  const r =
    isNum(groupId) && isNum(chapterId)
      ? await fetchData<{ group: Group; chapter: Chapter; details: Stage[] }>(`/movies/${groupId}/${chapterId}`)
      : NOT_FOUND;
  lifetime(r);
  if (!r.ok) return r;
  return {
    ok: true,
    data: {
      group: r.data.group,
      chapter: r.data.chapter,
      details: (r.data.details ?? []).map((d) => ({
        id: d.id,
        name: d.name,
        subName: d.subName,
        description: d.description,
        before: d.before ?? null,
        after: d.after ?? null,
      })),
    },
  };
}

/** A transcript, already turned into reader blocks (the raw payload is much larger). */
export async function getMovie(movieId: string): Promise<Loaded<MovieData>> {
  "use cache";
  cacheTag("huaxu", `movie-${movieId}`);
  const r = /^[A-Za-z0-9_-]{3,40}$/.test(movieId)
    ? await fetchData<{ movie: { id: string; actions: RawAction[] } }>(`/movies/full/${movieId}`)
    : NOT_FOUND;
  lifetime(r);
  return r.ok ? { ok: true, data: { id: r.data.movie.id, blocks: buildFlow(r.data.movie.actions ?? []) } } : r;
}

/** Game asset path ("image/bgcg/cg001_1") to its CDN URL. */
export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, "").replace(/\.(png|jpe?g|webp)$/i, "");
  return `https://assets.huaxu.app/glb/${clean}.webp`;
}

/** Movies of a chapter in reading order: each stage's "before" then "after" part. */
export function chapterMovies(details: Stage[]): { movieId: string; stage: Stage; part: "before" | "after" }[] {
  return details.flatMap((stage) =>
    (["before", "after"] as const).flatMap((part) => (stage[part] ? [{ movieId: stage[part]!, stage, part }] : [])),
  );
}
