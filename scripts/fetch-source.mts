// Fetches the story index and English transcripts from the huaxu API into .cache/.
//
//   node scripts/fetch-source.mts index              # .cache/tree.json (groups -> chapters -> stages)
//   node scripts/fetch-source.mts movies [groupId..] # .cache/source/{movieId}.json (skips existing)
//   node scripts/fetch-source.mts movies --refresh   # re-download everything
//
// Reads HUAXU_API_BASE / HUAXU_API_KEY from the environment or .env.local.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, ".cache");
const SRC = join(CACHE, "source");

function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  const file = join(ROOT, ".env.local");
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/.exec(line);
      if (m && !line.trimStart().startsWith("#")) env[m[1]] = m[2];
    }
  }
  for (const [k, v] of Object.entries(process.env)) if (k.startsWith("HUAXU_") && v) env[k] = v;
  return env;
}

const ENV = loadEnv();
const BASE = (ENV.HUAXU_API_BASE ?? "https://api.huaxu.app/servers/ap").replace(/\/$/, "");
const KEY = ENV.HUAXU_API_KEY ?? "";
const CONCURRENCY = 6;

async function get<T>(path: string, tries = 5): Promise<T | null> {
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "pgr-story-reader/0.1" };
  if (KEY) headers.Authorization = `Bearer ${KEY}`;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(BASE + path, { headers, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { status?: string; data?: T };
      if (body.status !== "success" || !body.data) throw new Error(`status=${body.status}`);
      return body.data;
    } catch (e) {
      if (i === tries - 1) {
        console.error("FAIL", path, (e as Error).message);
        return null;
      }
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  return null;
}

/** Map with at most `limit` promises in flight, preserving order. */
async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

interface Stage { id: number; before?: string | null; after?: string | null }
interface Chapter { id: number; name: string; details?: Stage[] }
interface Group { id: number; name: string; chapters?: Chapter[] }

async function index() {
  const root = await get<{ groups: Group[] }>("/movies");
  if (!root) throw new Error("could not load /movies");
  const groups = root.groups;
  await pool(groups, CONCURRENCY, async (g) => {
    g.chapters = (await get<{ chapters: Chapter[] }>(`/movies/${g.id}`))?.chapters ?? [];
  });
  const jobs = groups.flatMap((g) => (g.chapters ?? []).map((c) => ({ g, c })));
  await pool(jobs, CONCURRENCY, async ({ g, c }) => {
    c.details = (await get<{ details: Stage[] }>(`/movies/${g.id}/${c.id}`))?.details ?? [];
  });
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(join(CACHE, "tree.json"), JSON.stringify(groups, null, 1), "utf8");
  console.log(`groups ${groups.length}, chapters ${jobs.length}`);
}

async function movies(onlyGroups: Set<string>, refresh: boolean) {
  const tree: Group[] = JSON.parse(readFileSync(join(CACHE, "tree.json"), "utf8"));
  const ids = tree
    .filter((g) => !onlyGroups.size || onlyGroups.has(String(g.id)))
    .flatMap((g) => (g.chapters ?? []).flatMap((c) => (c.details ?? []).flatMap((d) => [d.before, d.after])))
    .filter((m): m is string => !!m);
  mkdirSync(SRC, { recursive: true });
  const todo = refresh ? ids : ids.filter((m) => !existsSync(join(SRC, `${m}.json`)));
  console.log(`movies ${ids.length}, to fetch ${todo.length}`);
  let done = 0;
  let failed = 0;
  await pool(todo, CONCURRENCY, async (mid) => {
    const data = await get(`/movies/full/${mid}`);
    if (data) writeFileSync(join(SRC, `${mid}.json`), JSON.stringify(data), "utf8");
    else failed++;
    if (++done % 200 === 0) console.log(`  ${done}/${todo.length} (failed ${failed})`);
  });
  console.log(`done ${done - failed}, failed ${failed}`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "index") await index();
else if (cmd === "movies") await movies(new Set(rest.filter((a) => !a.startsWith("--"))), rest.includes("--refresh"));
else {
  console.log("usage: node scripts/fetch-source.mts index | movies [groupId..] [--refresh]");
  process.exit(1);
}
