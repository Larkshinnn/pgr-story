// Writes content/manifest.json: which transcripts/chapters have Indonesian content and
// per-group/per-chapter progress, used by the site for badges and progress bars.
//
//   node scripts/build-manifest.mts
//
// Needs .cache/tree.json and .cache/source (scripts/fetch-source.mts). Transcripts with no
// translatable text (battle-only or animation-only) are listed in "empty" and don't count
// towards totals.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sourceUnits, type RawAction } from "../src/lib/story/units.ts";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, ".cache");
const CONTENT = join(ROOT, "content");

interface Stage { before?: string | null; after?: string | null }
interface Group { id: number; chapters: { id: number; details: Stage[] }[] }

const list = (dir: string) =>
  existsSync(dir) ? new Set(readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))) : new Set<string>();

const tree: Group[] = JSON.parse(readFileSync(join(CACHE, "tree.json"), "utf8"));
const translatedFiles = list(join(CONTENT, "id", "movies"));
const summaries = list(join(CONTENT, "summaries"));

const hasText = (movieId: string) => {
  const file = join(CACHE, "source", `${movieId}.json`);
  if (!existsSync(file)) return true;
  const actions: RawAction[] = JSON.parse(readFileSync(file, "utf8")).movie?.actions ?? [];
  return sourceUnits(actions).length > 0;
};

const groups: Record<string, { translated: number; total: number }> = {};
const chapters: Record<string, { translated: number; total: number; summary: boolean }> = {};
const movies: string[] = [];
const empty: string[] = [];

for (const g of tree) {
  const gp = { translated: 0, total: 0 };
  for (const c of g.chapters) {
    const cp = { translated: 0, total: 0, summary: summaries.has(String(c.id)) };
    for (const st of c.details ?? []) {
      for (const mid of [st.before, st.after]) {
        if (!mid) continue;
        if (!hasText(mid)) {
          empty.push(mid);
          continue;
        }
        cp.total++;
        if (translatedFiles.has(mid)) {
          cp.translated++;
          movies.push(mid);
        }
      }
    }
    chapters[c.id] = cp;
    gp.translated += cp.translated;
    gp.total += cp.total;
  }
  groups[g.id] = gp;
}

const manifest = { generatedAt: new Date().toISOString(), groups, chapters, movies: movies.sort(), empty: empty.sort() };
writeFileSync(join(CONTENT, "manifest.json"), JSON.stringify(manifest) + "\n", "utf8");
const total = Object.values(groups).reduce((n, g) => n + g.total, 0);
console.log(`manifest: ${movies.length}/${total} transcripts translated, ${summaries.size} summaries, ${empty.length} without text`);
