/**
 * Story structure from data/story/ (written by scripts/export-story.mts).
 *
 * The site no longer calls the upstream game API at runtime: the data is exported locally
 * and shipped with the repo. Chapters without an Indonesian translation are listed as
 * not translated and have no pages. English story text is never in these files.
 *
 * Every getter returns a Loaded<T>: the data, or a failure that says whether the thing
 * doesn't exist (→ not found) or couldn't be read (→ load error).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { buildFlow, type Block } from "./story/flow.ts";
import type { RawAction } from "./story/units.ts";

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
  /** False = no Indonesian translation yet; listed, but has no pages. */
  translated: boolean;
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

interface IndexFile {
  groups: { id: string; name: string; background: string; chapters: { id: string; name: string; translated: boolean; background: string }[] }[];
}

interface ChapterFile {
  id: string;
  group: string;
  name: string;
  background: string;
  stages: { id: number; subName?: string; name: string; description?: string; before: string | null; after: string | null }[];
}

const NOT_FOUND = { ok: false, notFound: true } as const;
const UNAVAILABLE = { ok: false, notFound: false } as const;
const DIR = path.join(process.cwd(), "data", "story");
const SAFE = /^[A-Za-z0-9_-]{1,40}$/;

/** Reads one exported JSON file; null when it does not exist. */
async function readStory<T>(...parts: string[]): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(DIR, ...parts), "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

async function loadIndex(): Promise<IndexFile | null> {
  "use cache";
  cacheTag("story", "index");
  cacheLife("max");
  return readStory<IndexFile>("index.json");
}

export async function getGroups(): Promise<Loaded<Group[]>> {
  const index = await loadIndex();
  if (!index) return UNAVAILABLE;
  return { ok: true, data: index.groups.map((g) => ({ id: Number(g.id), name: g.name, background: g.background })) };
}

export interface RoadmapChapter {
  id: number;
  groupId: string;
  groupName: string;
  /** Chapter code shown as the card heading ("00", "EX01", "ER03"). */
  code?: string;
  /** Indonesian title, or the roadmap label for chapters without a code. */
  title?: string;
  translated: boolean;
  background: string;
}

export interface RoadmapStep {
  label: string;
  chapters: RoadmapChapter[];
}

/** Reading order from content/roadmap.json (steps whose chapters exist; untranslated ones marked). */
export async function getRoadmap(): Promise<RoadmapStep[]> {
  "use cache";
  cacheTag("story", "roadmap");
  cacheLife("max");
  const steps = await readStory<{ label: string; chapters: (Omit<RoadmapChapter, "id"> & { id: string })[] }[]>("roadmap.json");
  return (steps ?? []).map((s) => ({
    label: s.label,
    chapters: s.chapters.map((c) => ({ ...c, id: Number(c.id) })),
  }));
}

export async function getGroup(groupId: string): Promise<Loaded<{ group: Group; chapters: Chapter[] }>> {
  const index = await loadIndex();
  if (!index) return UNAVAILABLE;
  const g = SAFE.test(groupId) ? index.groups.find((x) => x.id === groupId) : undefined;
  if (!g) return NOT_FOUND;
  return {
    ok: true,
    data: {
      group: { id: Number(g.id), name: g.name, background: g.background },
      chapters: g.chapters.map((c) => ({ id: Number(c.id), name: c.name, background: c.background, translated: c.translated })),
    },
  };
}

export async function getChapter(
  groupId: string,
  chapterId: string,
): Promise<Loaded<{ group: Group; chapter: Chapter; details: Stage[] }>> {
  "use cache";
  cacheTag("story", `chapter-${chapterId}`);
  cacheLife("max");
  if (!SAFE.test(groupId) || !SAFE.test(chapterId)) return NOT_FOUND;
  const file = await readStory<ChapterFile>("chapters", `${chapterId}.json`);
  if (!file || file.group !== groupId) return NOT_FOUND;
  const index = await loadIndex();
  const g = index?.groups.find((x) => x.id === groupId);
  if (!g) return NOT_FOUND;
  return {
    ok: true,
    data: {
      group: { id: Number(g.id), name: g.name, background: g.background },
      chapter: { id: Number(file.id), name: file.name, background: file.background, translated: true },
      details: file.stages.map((st) => ({
        id: st.id,
        name: st.name,
        subName: st.subName,
        description: st.description,
        before: st.before,
        after: st.after,
      })),
    },
  };
}

/** A transcript, already turned into reader blocks. */
export async function getMovie(movieId: string): Promise<Loaded<MovieData>> {
  "use cache";
  cacheTag("story", `movie-${movieId}`);
  cacheLife("max");
  if (!SAFE.test(movieId)) return NOT_FOUND;
  const file = await readStory<{ id: string; actions: RawAction[] }>("movies", `${movieId}.json`);
  if (!file) return NOT_FOUND;
  return { ok: true, data: { id: file.id, blocks: buildFlow(file.actions ?? []) } };
}

export { assetUrl } from "./assets.ts";

/** Movies of a chapter in reading order: each stage's "before" then "after" part. */
export function chapterMovies(details: Stage[]): { movieId: string; stage: Stage; part: "before" | "after" }[] {
  return details.flatMap((stage) =>
    (["before", "after"] as const).flatMap((part) => (stage[part] ? [{ movieId: stage[part]!, stage, part }] : [])),
  );
}
