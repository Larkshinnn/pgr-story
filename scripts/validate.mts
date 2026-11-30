// Validates translation files against the cached English source.
//
//   node scripts/validate.mts                 # every file in content/
//   node scripts/validate.mts zx00001ba ...   # only these movies
//   node scripts/validate.mts --chapter 1001  # movies, chapter meta and summary of a chapter
//   node scripts/validate.mts --chapter 1001 --meta-only  # chapter meta and summary only
//   add --json for machine-readable output
//   add --stamp to record a fingerprint of each English line ("src") in valid movie files,
//   so the reader can tell when the upstream text later changes
//
// Errors (exit code 1): unreadable JSON, wrong id, missing/extra/empty keys, changed markup,
// and in --chapter mode a missing chapter or summary file.
// Warnings: line identical to English (likely untranslated), changed line-break count,
// English changed since the line was stamped.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FORMAT_TAG, fingerprint, sourceUnits, type RawAction } from "../src/lib/story/units.ts";

const ROOT = join(import.meta.dirname, "..");
const CONTENT = join(ROOT, "content");
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const metaOnly = args.includes("--meta-only");
const stamp = args.includes("--stamp");
const chapterArg = args.includes("--chapter") ? args[args.indexOf("--chapter") + 1] : null;
const ids = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--chapter");

type Issue = { file: string; level: "error" | "warn"; key?: string; msg: string };
const issues: Issue[] = [];
const err = (file: string, msg: string, key?: string) => issues.push({ file, level: "error", key, msg });
const warn = (file: string, msg: string, key?: string) => issues.push({ file, level: "warn", key, msg });

// Markup a translation must keep exactly: formatting tags (phonetic annotations are translated,
// so only their shape counts), byte escapes and [player name]. Other <...> spans are story text:
// identifier-like ones (no spaces, e.g. <//WE>) must be copied verbatim, bracketed prose may be
// translated as long as the brackets stay.
const tokens = (s: string) => {
  const exact = [
    ...(s.match(FORMAT_TAG) ?? []).map((t) => (t.toLowerCase().startsWith("<phonetic=") ? "<phonetic=>" : t.toLowerCase())),
    ...(s.match(/\{\d{1,3}(?:\|\s*\d{1,3}\s*)+\}|\[player name\]/g) ?? []),
  ];
  const other = (s.replace(FORMAT_TAG, "").match(/<[^<>]{1,200}>/g) ?? []);
  const ids = other.filter((t) => !/\s/.test(t));
  return [...exact, ...ids].sort().join(" ") + ` | prose-brackets:${other.length - ids.length}`;
};
const wordCount = (s: string) => s.replace(FORMAT_TAG, " ").split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
const breaks = (s: string) => (s.match(/\n|\\n/g) ?? []).length;

// Translation files are free-form JSON written by people/agents; fields are checked one by one below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function readJson(file: string): any {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    err(file, `invalid JSON: ${(e as Error).message}`);
    return null;
  }
}

function checkMovie(id: string) {
  const file = `content/id/movies/${id}.json`;
  const path = join(ROOT, file);
  const srcPath = join(ROOT, ".cache", "source", `${id}.json`);
  const actions: RawAction[] | null = existsSync(srcPath) ? (JSON.parse(readFileSync(srcPath, "utf8")).movie?.actions ?? []) : null;
  const source = new Map((actions ? sourceUnits(actions) : []).map((u) => [u.key, u.text]));

  if (!existsSync(path)) {
    // Battle/animation-only transcripts have nothing to translate and need no file.
    if (actions && source.size === 0) return;
    return err(file, "missing file");
  }
  const tr = readJson(path);
  if (!tr) return;
  if (tr.id !== id) err(file, `id is ${JSON.stringify(tr.id)}, expected ${id}`);
  if (typeof tr.lines !== "object" || tr.lines === null) return err(file, "missing lines object");
  if (tr.speakers !== undefined && (typeof tr.speakers !== "object" || Array.isArray(tr.speakers))) err(file, "speakers must be an object");
  if (!actions) return warn(file, "no cached source; run: npm run content:fetch");

  const before = issues.filter((i) => i.level === "error").length;
  for (const [key, en] of source) {
    const t = tr.lines[key];
    if (typeof t !== "string" || !t.trim()) {
      err(file, "missing or empty translation", key);
      continue;
    }
    if (tokens(en) !== tokens(t)) err(file, `markup changed: [${tokens(en)}] -> [${tokens(t)}]`, key);
    if (t.trim() === en.trim() && wordCount(en) >= 4) warn(file, "identical to English", key);
    if (breaks(en) !== breaks(t)) warn(file, `line breaks ${breaks(en)} -> ${breaks(t)}`, key);
    if (tr.src?.[key] && tr.src[key] !== fingerprint(en)) warn(file, "English changed since this line was translated", key);
  }
  for (const key of Object.keys(tr.lines)) if (!source.has(key)) err(file, "unknown key (not in source)", key);

  const clean = issues.filter((i) => i.level === "error").length === before;
  if (stamp && clean) {
    tr.src = Object.fromEntries([...source].map(([key, en]) => [key, fingerprint(en)]));
    writeFileSync(path, `${JSON.stringify(tr, null, 2)}\n`, "utf8");
  }
}

function checkChapter(chapterId: string, required: boolean) {
  const file = `content/id/chapters/${chapterId}.json`;
  const path = join(ROOT, file);
  if (!existsSync(path)) return required ? err(file, "missing file") : undefined;
  const c = readJson(path);
  if (!c) return;
  if (String(c.id) !== chapterId) err(file, `id is ${JSON.stringify(c.id)}, expected ${chapterId}`);
  if (typeof c.name !== "string" || !c.name.trim()) err(file, "missing name");
  if (typeof c.stages !== "object" || c.stages === null) err(file, "missing stages object");
  const metaPath = join(ROOT, "pipeline", "work", "chapters", `${chapterId}.txt`);
  if (existsSync(metaPath) && c.stages) {
    for (const line of readFileSync(metaPath, "utf8").split("\n")) {
      const m = /^stage\.(\d+)\.(name|description)\t/.exec(line);
      if (m && !c.stages[m[1]]?.[m[2]]?.trim?.()) err(file, `missing stage ${m[2]}`, `stage.${m[1]}.${m[2]}`);
    }
  }
}

function checkSummary(chapterId: string, required: boolean) {
  const file = `content/summaries/${chapterId}.json`;
  const path = join(ROOT, file);
  if (!existsSync(path)) return required ? err(file, "missing file") : undefined;
  const s = readJson(path);
  if (!s) return;
  // Top-level "id" is the Indonesian summary; the chapter number lives in "chapterId".
  if (s.chapterId !== undefined && String(s.chapterId) !== chapterId) err(file, `chapterId is ${JSON.stringify(s.chapterId)}, expected ${chapterId}`);
  for (const lang of ["en", "id"]) {
    const v = s[lang];
    if (typeof v !== "object" || v === null || Array.isArray(v)) {
      err(
        file,
        `missing ${lang} summary object` +
          (lang === "id" ? ' (top-level "id" must be the Indonesian summary; put the chapter number in "chapterId")' : ""),
      );
      continue;
    }
    if (typeof v.tldr !== "string" || !v.tldr.trim()) err(file, `${lang}.tldr missing`);
    for (const k of ["summary", "characters", "events"]) {
      if (!Array.isArray(v[k]) || !v[k].length || v[k].some((x: unknown) => typeof x !== "string" || !x.trim()))
        err(file, `${lang}.${k} must be a non-empty array of strings`);
    }
  }
}

let movieIds: string[] = ids;
let chapterIds: string[] = [];
if (chapterArg) {
  const chapters = JSON.parse(readFileSync(join(ROOT, "pipeline", "chapters.json"), "utf8"));
  const ch = chapters.find((c: { chapterId: number }) => String(c.chapterId) === chapterArg);
  if (!ch) throw new Error(`chapter ${chapterArg} not in pipeline/chapters.json (run scripts/extract.mts)`);
  movieIds = metaOnly ? [] : ch.movies;
  chapterIds = [chapterArg];
} else if (!ids.length) {
  const list = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)) : []);
  movieIds = list(join(CONTENT, "id", "movies"));
  chapterIds = [...new Set([...list(join(CONTENT, "id", "chapters")), ...list(join(CONTENT, "summaries"))])];
}

movieIds.forEach(checkMovie);
chapterIds.forEach((c) => {
  checkChapter(c, !!chapterArg);
  checkSummary(c, !!chapterArg);
});

const errors = issues.filter((i) => i.level === "error");
const warns = issues.filter((i) => i.level === "warn");
if (asJson) {
  console.log(JSON.stringify({ checkedMovies: movieIds.length, checkedChapters: chapterIds.length, errors, warnings: warns }, null, 1));
} else {
  for (const i of issues) console.log(`${i.level.toUpperCase().padEnd(5)} ${i.file}${i.key ? ` [${i.key}]` : ""}: ${i.msg}`);
  console.log(`checked ${movieIds.length} movies, ${chapterIds.length} chapters: ${errors.length} errors, ${warns.length} warnings`);
}
process.exit(errors.length ? 1 : 0);
