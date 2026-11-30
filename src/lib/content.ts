/**
 * Static translation content shipped in the repo under content/.
 * Read with fs inside cached functions: filled at build/first request, refreshed per deploy.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";

export interface MovieTranslation {
  id: string;
  lines: Record<string, string>;
  speakers?: Record<string, string>;
  /** Fingerprint of the English each line was translated from (see units.fingerprint). */
  src?: Record<string, string>;
}

export interface ChapterMeta {
  id: number;
  name: string;
  stages: Record<string, { name?: string; description?: string }>;
}

export interface SummaryText {
  tldr: string;
  summary: string[];
  characters: string[];
  events: string[];
}

export interface Progress {
  translated: number;
  total: number;
}

export interface Manifest {
  generatedAt: string;
  groups: Record<string, Progress>;
  chapters: Record<string, Progress & { summary: boolean }>;
  movies: string[];
  empty: string[];
}

const CONTENT = path.join(process.cwd(), "content");
const SAFE = /^[A-Za-z0-9_-]{1,40}$/;

async function readJson<T>(...parts: string[]): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(CONTENT, ...parts), "utf8")) as T;
  } catch {
    return null;
  }
}

export async function getMovieTranslation(movieId: string): Promise<MovieTranslation | null> {
  "use cache";
  cacheLife("max");
  return SAFE.test(movieId) ? readJson<MovieTranslation>("id", "movies", `${movieId}.json`) : null;
}

export async function getChapterMeta(chapterId: string | number): Promise<ChapterMeta | null> {
  "use cache";
  cacheLife("max");
  return SAFE.test(String(chapterId)) ? readJson<ChapterMeta>("id", "chapters", `${chapterId}.json`) : null;
}

export async function getSummary(chapterId: string | number): Promise<{ en: SummaryText; id: SummaryText } | null> {
  "use cache";
  cacheLife("max");
  if (!SAFE.test(String(chapterId))) return null;
  return readJson<{ en: SummaryText; id: SummaryText }>("summaries", `${chapterId}.json`);
}

export async function getSpeakers(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("max");
  return (await readJson<Record<string, string>>("id", "speakers.json")) ?? {};
}

export async function getGroupNames(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("max");
  return (await readJson<Record<string, string>>("id", "groups.json")) ?? {};
}

export async function getManifest(): Promise<Manifest> {
  "use cache";
  cacheLife("max");
  return (
    (await readJson<Manifest>("manifest.json")) ?? { generatedAt: "", groups: {}, chapters: {}, movies: [], empty: [] }
  );
}
