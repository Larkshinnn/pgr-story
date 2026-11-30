// Runs the reader's flow parser over every cached transcript and reports problems:
// crashes, translatable lines that are never shown, and lines shown more than once.
//
//   node scripts/check-flow.mts            # summary
//   node scripts/check-flow.mts zx01618ba  # details for some transcripts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildFlow, flowUnits, type Block } from "../src/lib/story/flow.ts";
import { sourceUnits, type RawAction } from "../src/lib/story/units.ts";
import { parseRichText } from "../src/lib/story/rich-text.ts";

const dir = join(import.meta.dirname, "..", ".cache", "source");
const only = process.argv.slice(2);
const files = only.length ? only.map((id) => `${id}.json`) : readdirSync(dir);

let total = 0, reached = 0, choices = 0, unmerged = 0, errors = 0, duplicated = 0, slowest = 0, slowestId = "";
const unreachedBy: [string, number, number][] = [];
const dupBy: [string, number][] = [];
const kinds = new Map<string, number>();

const count = (b: Block[]) => {
  for (const x of b) {
    kinds.set(x.kind, (kinds.get(x.kind) ?? 0) + 1);
    if (x.kind === "choice") {
      choices++;
      if (!x.converges) unmerged++;
      x.options.forEach((o) => count(o.blocks));
    }
  }
};

for (const f of files) {
  const id = f.slice(0, -5);
  const actions: RawAction[] = JSON.parse(readFileSync(join(dir, f), "utf8")).movie?.actions ?? [];
  try {
    const t0 = performance.now();
    const blocks = buildFlow(actions);
    const ms = performance.now() - t0;
    if (ms > slowest) [slowest, slowestId] = [ms, id];
    count(blocks);
    const shown = flowUnits(blocks).map((u) => u.key);
    const times = new Map<string, number>();
    for (const k of shown) times.set(k, (times.get(k) ?? 0) + 1);
    const dups = [...times.values()].filter((n) => n > 1).reduce((n, c) => n + c - 1, 0);
    duplicated += dups;
    if (dups) dupBy.push([id, dups]);
    const units = sourceUnits(actions);
    const missed = units.filter((u) => !times.has(u.key));
    total += units.length;
    reached += units.length - missed.length;
    if (missed.length) unreachedBy.push([id, missed.length, units.length]);
    for (const u of units) parseRichText(u.text);
    if (only.length) {
      console.log(`${id}: ${units.length} units, ${missed.length} unreached, ${dups} duplicated, ${ms.toFixed(1)} ms`);
      for (const u of missed.slice(0, 10)) console.log(`  unreached ${u.key}: ${u.text.slice(0, 80)}`);
    }
  } catch (e) {
    errors++;
    console.log("ERROR", id, (e as Error).message);
  }
}

unreachedBy.sort((a, b) => b[1] - a[1]);
dupBy.sort((a, b) => b[1] - a[1]);
console.log({
  files: files.length,
  errors,
  units: total,
  reached,
  unreachedPct: total ? ((100 * (total - reached)) / total).toFixed(3) : "0",
  duplicated,
  choices,
  unmerged,
  slowestMs: `${slowest.toFixed(1)} (${slowestId})`,
});
console.log("block kinds", Object.fromEntries(kinds));
if (unreachedBy.length) console.log("most unreached:", unreachedBy.slice(0, 10).map(([f, m, t]) => `${f} ${m}/${t}`).join("  "));
if (dupBy.length) console.log("most duplicated:", dupBy.slice(0, 10).map(([f, n]) => `${f} ${n}`).join("  "));
