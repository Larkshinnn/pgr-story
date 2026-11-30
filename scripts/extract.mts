// Builds the translation work files from the cached English source.
//
//   node scripts/extract.mts
//
// Inputs : .cache/tree.json, .cache/source/{movieId}.json  (see scripts/fetch-source.mts)
// Outputs: pipeline/work/src/{movieId}.txt      one line per text unit: key<TAB>speaker<TAB>text
//          pipeline/work/chapters/{chapterId}.txt chapter + stage names/descriptions to translate
//          pipeline/chapters.json                chapter list in story order with word counts
//          pipeline/batches.json                 translation batches (<= BATCH_WORDS words each)
//
// Speaker column: a name, "-" for narration, ">" for a Commandant choice, "#" for a
// caption/title card. Newlines inside text are written as the two characters "\n".
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { needsTranslation, sourceUnits, speakerOf, type RawAction } from "../src/lib/story/units.ts";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, ".cache");
const OUT = join(ROOT, "pipeline");
const BATCH_WORDS = 10000;

interface Stage { id: number; name: string; subName?: string; description?: string; before?: string | null; after?: string | null }
interface Chapter { id: number; name: string; details: Stage[] }
interface Group { id: number; name: string; chapters: Chapter[] }

const tree: Group[] = JSON.parse(readFileSync(join(CACHE, "tree.json"), "utf8"));
mkdirSync(join(OUT, "work", "src"), { recursive: true });
mkdirSync(join(OUT, "work", "chapters"), { recursive: true });

const words = (s: string) => s.replace(/<[^<>]*>/g, " ").split(/\s+/).filter(Boolean).length;
const oneLine = (s: string) => s.replace(/\r?\n/g, "\\n").replace(/\t/g, " ");

function columnFor(a: RawAction): string {
  if (a.type === "Dialog" || a.type === "Dialog3D") return speakerOf(a) || "-";
  return a.type === "Selection" ? ">" : "#";
}

const chapters: object[] = [];
const batches: object[] = [];
let totalWords = 0;

for (const g of tree) {
  for (const c of g.chapters) {
    const movies: { id: string; words: number; stage: Stage; part: "before" | "after" }[] = [];
    for (const st of c.details ?? []) {
      for (const part of ["before", "after"] as const) {
        const mid = st[part];
        if (!mid) continue;
        const file = join(CACHE, "source", `${mid}.json`);
        if (!existsSync(file)) {
          console.warn("missing source", mid);
          continue;
        }
        const data = JSON.parse(readFileSync(file, "utf8"));
        const actions: RawAction[] = data.movie?.actions ?? [];
        const lines: string[] = [
          `@movie ${mid}`,
          `@where ${g.name} › ${c.name} › ${st.subName ? st.subName + " " : ""}${st.name} (${part === "before" ? "before battle" : "after battle"})`,
        ];
        let w = 0;
        const byId = new Map(actions.map((a) => [a.actionId, a]));
        for (const u of sourceUnits(actions)) {
          lines.push(`${u.key}\t${columnFor(byId.get(Number.parseInt(u.key, 10))!)}\t${oneLine(u.text)}`);
          w += words(u.text);
        }
        writeFileSync(join(OUT, "work", "src", `${mid}.txt`), lines.join("\n") + "\n", "utf8");
        movies.push({ id: mid, words: w, stage: st, part });
      }
    }

    // Chapter metadata to translate (chapter title, stage names and descriptions).
    const meta = [`@chapter ${c.id}`, `@group ${g.name}`, `name\t${oneLine(c.name)}`];
    for (const st of c.details ?? []) {
      if (st.name?.trim()) meta.push(`stage.${st.id}.name\t${oneLine(st.name)}`);
      if (st.description?.trim() && needsTranslation(st.description)) meta.push(`stage.${st.id}.description\t${oneLine(st.description)}`);
    }
    writeFileSync(join(OUT, "work", "chapters", `${c.id}.txt`), meta.join("\n") + "\n", "utf8");

    const chapterWords = movies.reduce((n, m) => n + m.words, 0);
    totalWords += chapterWords;
    chapters.push({ groupId: g.id, group: g.name, chapterId: c.id, name: c.name, words: chapterWords, movies: movies.map((m) => m.id) });

    let cur: { id: string; words: number }[] = [];
    let curWords = 0;
    let part = 1;
    const flush = () => {
      if (!cur.length) return;
      batches.push({ batchId: `${c.id}-${part++}`, groupId: g.id, chapterId: c.id, chapter: c.name, words: curWords, movies: cur.map((m) => m.id) });
      cur = [];
      curWords = 0;
    };
    for (const m of movies) {
      if (curWords && curWords + m.words > BATCH_WORDS) flush();
      cur.push(m);
      curWords += m.words;
    }
    flush();
  }
}

writeFileSync(join(OUT, "chapters.json"), JSON.stringify(chapters, null, 1), "utf8");
writeFileSync(join(OUT, "batches.json"), JSON.stringify(batches, null, 1), "utf8");
console.log(`chapters ${chapters.length}, batches ${batches.length}, words ${totalWords}`);
