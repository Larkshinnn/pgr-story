/**
 * Writes the story structure the site renders from: data/story/.
 *
 * Only chapters that have an Indonesian chapter file (content/id/chapters) are exported
 * in full. Every English text in them is replaced by HIDDEN_TEXT, so the output holds the
 * shape of the story (branches, backgrounds, speakers, stage ids) but no English text.
 * Other chapters only appear in the index, marked as not translated yet.
 *
 * Reads .cache/ (run `npm run content:fetch` first). Run after changing content/:
 *   node scripts/export-story.mts        (npm run story:export)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HIDDEN_TEXT, needsTranslation, redundantReviewIds, type RawAction } from "../src/lib/story/units.ts";

interface TreeStage {
  id: number;
  subName?: string;
  before: string | null;
  after: string | null;
}
interface TreeChapter {
  id: number;
  name?: string;
  background: string;
  details?: TreeStage[];
}
interface TreeGroup {
  id: number;
  background: string;
  chapters?: TreeChapter[];
}
interface ChapterMeta {
  name: string;
  stages?: Record<string, { name?: string; description?: string }>;
}
interface MovieSpeakers {
  speakers?: Record<string, string>;
}

const ROOT = join(import.meta.dirname, "..");
const CONTENT = join(ROOT, "content", "id");
const CACHE = join(ROOT, ".cache");
const OUT = join(ROOT, "data", "story");

function readJson<T>(p: string): T {
  return JSON.parse(readFileSync(p, "utf8")) as T;
}
const writeJson = (p: string, v: unknown) => {
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, JSON.stringify(v), "utf8");
};

const groupNames = readJson<Record<string, string>>(join(CONTENT, "groups.json"));
const globalSpeakers = readJson<Record<string, string>>(join(CONTENT, "speakers.json"));
const tree = readJson<TreeGroup[]>(join(CACHE, "tree.json"));

const TEXT_FIELDS = ["dialogContent", "content", "content2", "title"] as const;
const DIALOG = new Set(["Dialog", "Dialog3D"]);

/** Keeps punctuation-only text (it is not story text); hides anything with letters. */
const hide = (v: unknown): unknown => (typeof v === "string" && needsTranslation(v) ? HIDDEN_TEXT : v);

function sanitize(a: RawAction, speakers: Record<string, string>, redundant: Set<number>): Record<string, unknown> {
  const out: Record<string, unknown> = { actionId: a.actionId, type: a.type };
  if (a.nextActionId !== undefined) out.nextActionId = a.nextActionId;
  if (a.isEnd !== undefined) out.isEnd = a.isEnd;
  if (typeof a.image === "string") out.image = a.image;
  if (Array.isArray(a.images)) out.images = a.images.filter((x) => typeof x === "string");
  for (const k of TEXT_FIELDS) if (a[k] !== undefined) out[k] = hide(a[k]);
  if (Array.isArray(a.subTitles)) out.subTitles = a.subTitles.map(hide);
  if (typeof a.roleName === "string") {
    if (DIALOG.has(a.type)) {
      // Speaker labels are names; store the Indonesian label that the reader shows.
      const name = a.roleName.trim();
      out.roleName = speakers[name] ?? globalSpeakers[name] ?? name;
    } else {
      out.roleName = hide(a.roleName);
    }
  }
  if (Array.isArray(a.selectList)) {
    out.selectList = a.selectList.map((o) => {
      const opt = (o ?? {}) as { actionId?: number; dialogContent?: unknown };
      return { actionId: opt.actionId, dialogContent: hide(opt.dialogContent) };
    });
  }
  if (a.type === "AddReview") out.redundant = redundant.has(a.actionId);
  return out;
}

function sizeOf(dir: string): number {
  let total = 0;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    total += statSync(p).isDirectory() ? sizeOf(p) : statSync(p).size;
  }
  return total;
}

rmSync(OUT, { recursive: true, force: true });

interface IndexChapter {
  id: string;
  name: string;
  translated: boolean;
  background: string;
}
/** Chapter code at the start of an English title ("21", "EX01", "ER03"); no title text is kept. */
const leadingCode = (name: string) => name.match(/^(?:[A-Z]{1,3})?\d+/)?.[0];
const isCode = (name: string) => /^(?:[A-Z]{1,3})?\d+$/.test(name);
const warnings: string[] = [];
let movieCount = 0;
let translatedChapters = 0;

const index = tree.map((group) => ({
  id: String(group.id),
  name: groupNames[String(group.id)] ?? `Kategori ${group.id}`,
  background: group.background,
  chapters: (group.chapters ?? []).map((c, i): IndexChapter => {
    const metaPath = join(CONTENT, "chapters", `${c.id}.json`);
    if (!existsSync(metaPath)) {
      return { id: String(c.id), name: leadingCode(c.name ?? "") ?? `Bagian ${i + 1}`, translated: false, background: c.background };
    }
    const meta = readJson<ChapterMeta>(metaPath);
    translatedChapters++;
    const stages = (c.details ?? []).map((st) => {
      const m = meta.stages?.[String(st.id)] ?? {};
      if (!m.name) warnings.push(`chapter ${c.id}: stage ${st.id} has no Indonesian name`);
      return {
        id: st.id,
        subName: st.subName || undefined,
        name: m.name ?? `Bagian ${st.id}`,
        description: m.description || undefined,
        before: st.before ?? null,
        after: st.after ?? null,
      };
    });
    writeJson(join(OUT, "chapters", `${c.id}.json`), {
      id: String(c.id),
      group: String(group.id),
      name: meta.name,
      background: c.background,
      stages,
    });
    for (const st of stages) {
      for (const movieId of [st.before, st.after].filter((x): x is string => !!x)) {
        const srcPath = join(CACHE, "source", `${movieId}.json`);
        if (!existsSync(srcPath)) {
          warnings.push(`movie ${movieId}: no source file`);
          continue;
        }
        const movie = readJson<{ movie: { actions?: RawAction[] } }>(srcPath).movie;
        const actions: RawAction[] = movie.actions ?? [];
        const movieTranslation = join(CONTENT, "movies", `${movieId}.json`);
        const speakers = existsSync(movieTranslation) ? (readJson<MovieSpeakers>(movieTranslation).speakers ?? {}) : {};
        const redundant = redundantReviewIds(actions);
        writeJson(join(OUT, "movies", `${movieId}.json`), {
          id: movieId,
          actions: actions.map((a) => sanitize(a, speakers, redundant)),
        });
        movieCount++;
      }
    }
    return { id: String(c.id), name: meta.name, translated: true, background: c.background };
  }),
}));

writeJson(join(OUT, "index.json"), { groups: index });

// Reading roadmap (content/roadmap.json): every step whose chapters exist in the index, in the
// given order; untranslated chapters are kept and marked. Steps with unknown chapters are skipped.
interface RoadmapStep {
  label: string;
  chapters: number[];
}
interface ChapterInfo {
  groupId: string;
  groupName: string;
  translated: boolean;
  name: string;
  background: string;
}
const roadmapDefs = readJson<RoadmapStep[]>(join(ROOT, "content", "roadmap.json"));
const chapterInfo = new Map<number, ChapterInfo>();
for (const g of index) {
  for (const c of g.chapters) {
    chapterInfo.set(Number(c.id), { groupId: g.id, groupName: g.name, translated: c.translated, name: c.name, background: c.background });
  }
}
const roadmap = roadmapDefs
  .map((step) => ({
    label: step.label,
    chapters: step.chapters.flatMap((id) => {
      const info = chapterInfo.get(id);
      if (!info) return [];
      // Card heading = code ("00", "EX01", "ER03"); title = Indonesian title (translated) or the step
      // label when the chapter has no code (e.g. "Recitatico di Fantasia").
      const code = info.translated ? leadingCode(info.name) : isCode(info.name) ? info.name : undefined;
      const title = info.translated
        ? info.name.replace(/^(?:[A-Z]{1,3})?\d+\s*/, "") || undefined
        : code
          ? undefined
          : step.label;
      return [
        {
          id: String(id),
          groupId: info.groupId,
          groupName: info.groupName,
          code,
          title,
          translated: info.translated,
          background: info.background,
        },
      ];
    }),
  }))
  .filter((step) => step.chapters.length > 0);
writeJson(join(OUT, "roadmap.json"), roadmap);
const readable = roadmap.filter((s) => s.chapters.some((c) => c.translated)).length;
console.log(`roadmap: ${roadmap.length} steps (${readable} with translated chapters)`);

console.log(`story: ${translatedChapters} translated chapters, ${movieCount} movies`);
console.log(`size: ${(sizeOf(OUT) / 1048576).toFixed(1)} MB`);
for (const w of warnings) console.log(`warn: ${w}`);
