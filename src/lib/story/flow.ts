/**
 * Turns the raw action list of a story transcript into readable blocks.
 *
 * The game script is a small state machine: actions run in array order unless an
 * action sets `nextActionId` or `isEnd`, and a `Selection` jumps to the actionId of
 * the chosen option (0 or an unknown id means "carry on as if no jump was set").
 *
 * Branches usually re-join. The re-join point of a choice is its immediate
 * post-dominator: the first action that every path from the choice must pass
 * through. Each option is rendered up to that point, then the story continues once.
 * "Hub menus" whose options all loop back to the menu (explore A, B, C, then the game
 * moves on) get an implicit exit to the action right after the menu's region.
 */
import { redundantReviewIds, speakerOf, textUnits, type RawAction } from "./units.ts";

export interface Unit {
  key: string;
  en: string;
}

export interface ChoiceOption {
  text: Unit;
  /** Other options that lead to exactly the same place (shown in the same tab). */
  alt: Unit[];
  blocks: Block[];
}

export type Block =
  | { kind: "scene"; id: number; image: string; insert?: boolean }
  | { kind: "location"; id: number; title?: Unit; subtitles: Unit[] }
  | { kind: "title"; id: number; title?: Unit; content?: Unit; content2?: Unit }
  | { kind: "line"; id: number; speaker: string; text: Unit }
  | { kind: "caption"; id: number; style: "fullscreen" | "center" | "text" | "review"; text: Unit; sub?: Unit }
  | { kind: "choice"; id: number; options: ChoiceOption[]; converges: boolean };

const MAX_STEPS = 20000;
const MAX_DEPTH = 40;
const MAX_OPTIONS = 16;
const EXIT = Number.MIN_SAFE_INTEGER;

interface RawOption {
  dialogContent?: string;
  actionId?: number;
}

interface Base {
  byId: Map<number, RawAction>;
  index: Map<number, number>;
  actions: RawAction[];
}

interface Script extends Base {
  /** Immediate post-dominator of each action (EXIT = end of script); missing = never reaches the end. */
  ipdom: Map<number, number>;
  skipReviews: Set<number>;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

function optionsOf(a: RawAction): RawOption[] {
  return Array.isArray(a.selectList) ? (a.selectList as RawOption[]).slice(0, MAX_OPTIONS) : [];
}

function sequentialNext(s: Base, a: RawAction): number | null {
  const i = s.index.get(a.actionId);
  return i === undefined ? null : (s.actions[i + 1]?.actionId ?? null);
}

function nextOf(s: Base, a: RawAction): number | null {
  if (a.isEnd) return null;
  if (typeof a.nextActionId === "number" && s.byId.has(a.nextActionId)) return a.nextActionId;
  return sequentialNext(s, a);
}

/**
 * Where choosing `opt` sends the player. A target of 0, an unknown id or the Selection
 * itself (seen on final "Yes." prompts) means "carry on as if no jump was set".
 */
function optionTarget(s: Base, sel: RawAction, opt: RawOption): number | null {
  const t = opt.actionId;
  if (typeof t === "number" && t !== 0 && t !== sel.actionId && s.byId.has(t)) return t;
  return nextOf(s, sel);
}

// ---------------------------------------------------------------------------
// Control-flow graph and post-dominators
// ---------------------------------------------------------------------------

function buildGraph(base: Base): Map<number, number[]> {
  const succ = new Map<number, number[]>();
  const orExit = (n: number | null) => (n === null ? EXIT : n);
  for (const a of base.byId.values()) {
    const opts = a.type === "Selection" ? optionsOf(a) : [];
    const next = opts.length ? opts.map((o) => orExit(optionTarget(base, a, o))) : [orExit(nextOf(base, a))];
    succ.set(a.actionId, [...new Set(next)]);
  }
  succ.set(EXIT, []);

  // Hub menus: if the options only ever lead back to the menu (never to the end), add an
  // implicit exit after the region they cover. Later menus are handled first and the pass
  // repeats, so a menu nested after another one gets its exit before the outer one is judged.
  const hubs = [...base.byId.values()].filter((a) => a.type === "Selection" && optionsOf(a).length >= 2).reverse();
  const augmented = new Set<number>();
  for (let pass = 0, changed = true; changed && pass < 5; pass++) {
    changed = false;
    for (const a of hubs) {
      if (augmented.has(a.actionId)) continue;
      const seen = new Set<number>([a.actionId]);
      const queue = [...(succ.get(a.actionId) ?? [])];
      let exits = false;
      let loopsBack = false;
      let maxIndex = base.index.get(a.actionId) ?? 0;
      while (queue.length && !exits) {
        const n = queue.pop()!;
        if (n === EXIT) exits = true;
        if (n === a.actionId) loopsBack = true;
        if (seen.has(n)) continue;
        seen.add(n);
        maxIndex = Math.max(maxIndex, base.index.get(n) ?? 0);
        queue.push(...(succ.get(n) ?? []));
      }
      if (!exits && loopsBack) {
        succ.get(a.actionId)!.push(base.actions[maxIndex + 1]?.actionId ?? EXIT);
        augmented.add(a.actionId);
        changed = true;
      }
    }
  }
  return succ;
}

/** Immediate post-dominators (Cooper, Harvey & Kennedy, "A Simple, Fast Dominance Algorithm") on the reversed graph. */
function postDominators(succ: Map<number, number[]>): Map<number, number> {
  const pred = new Map<number, number[]>();
  for (const [n, outs] of succ) {
    for (const m of outs) {
      const list = pred.get(m);
      if (list) list.push(n);
      else pred.set(m, [n]);
    }
  }

  // Post-order of the reversed graph, rooted at EXIT (iterative DFS).
  const order: number[] = [];
  const visited = new Set<number>([EXIT]);
  const stack: [number, number][] = [[EXIT, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const ins = pred.get(top[0]) ?? [];
    if (top[1] < ins.length) {
      const m = ins[top[1]++];
      if (!visited.has(m)) {
        visited.add(m);
        stack.push([m, 0]);
      }
    } else {
      order.push(top[0]);
      stack.pop();
    }
  }
  const po = new Map(order.map((n, i) => [n, i]));
  const idom = new Map<number, number>([[EXIT, EXIT]]);
  const intersect = (a: number, b: number) => {
    while (a !== b) {
      while (po.get(a)! < po.get(b)!) a = idom.get(a)!;
      while (po.get(b)! < po.get(a)!) b = idom.get(b)!;
    }
    return a;
  };
  for (let changed = true, rounds = 0; changed && rounds < 1000; rounds++) {
    changed = false;
    for (let i = order.length - 2; i >= 0; i--) {
      const n = order[i];
      let best: number | undefined;
      for (const m of succ.get(n) ?? []) {
        if (!idom.has(m)) continue;
        best = best === undefined ? m : intersect(m, best);
      }
      if (best !== undefined && idom.get(n) !== best) {
        idom.set(n, best);
        changed = true;
      }
    }
  }
  idom.delete(EXIT);
  return idom;
}

function makeScript(actions: RawAction[]): Script {
  const byId = new Map<number, RawAction>();
  const index = new Map<number, number>();
  actions.forEach((a, i) => {
    if (!byId.has(a.actionId)) {
      byId.set(a.actionId, a);
      index.set(a.actionId, i);
    }
  });
  const base = { byId, index, actions };
  return { ...base, ipdom: postDominators(buildGraph(base)), skipReviews: redundantReviewIds(actions) };
}

/** Where the branches of Selection `id` re-join (null: they never do, e.g. different endings). */
function mergeOf(s: Script, id: number): number | null {
  const m = s.ipdom.get(id);
  return m === undefined || m === EXIT ? null : m;
}

// ---------------------------------------------------------------------------
// Blocks
// ---------------------------------------------------------------------------

function unitMap(a: RawAction): Map<string, Unit> {
  return new Map(textUnits(a).map((u) => [u.key, { key: u.key, en: u.text }]));
}

/** Blocks for a single non-choice action. */
function blocksFor(s: Script, a: RawAction): Block[] {
  const id = a.actionId;
  const u = unitMap(a);
  switch (a.type) {
    case "BgSwitch": {
      const image = str(a.image);
      return image ? [{ kind: "scene", id, image }] : [];
    }
    case "ShowInsertPanel": {
      const image = str(a.image);
      return image ? [{ kind: "scene", id, image, insert: true }] : [];
    }
    case "BgGroup": {
      const images = Array.isArray(a.images) ? a.images.filter((x): x is string => typeof x === "string" && !!x) : [];
      return images.map((image) => ({ kind: "scene" as const, id, image, insert: true }));
    }
    case "Dialog":
    case "Dialog3D": {
      const text = u.get(`${id}`);
      return text ? [{ kind: "line", id, speaker: speakerOf(a), text }] : [];
    }
    case "AddReview": {
      if (s.skipReviews.has(id)) return [];
      const text = u.get(`${id}`);
      return text ? [{ kind: "caption", id, style: "review", text, sub: u.get(`${id}.r`) }] : [];
    }
    case "FullScreenDialog":
    case "FullScreenDialogNew": {
      const text = u.get(`${id}`);
      return text ? [{ kind: "caption", id, style: "fullscreen", text }] : [];
    }
    case "TextAppear": {
      const text = u.get(`${id}`);
      return text ? [{ kind: "caption", id, style: "text", text }] : [];
    }
    case "CenterTips": {
      const text = u.get(`${id}`);
      return text ? [{ kind: "caption", id, style: "center", text }] : [];
    }
    case "LeftTitleAppear": {
      const title = u.get(`${id}.t`);
      const subtitles = [...u.values()].filter((x) => /\.s\d+$/.test(x.key));
      return title || subtitles.length ? [{ kind: "location", id, title, subtitles }] : [];
    }
    case "Theme": {
      const title = u.get(`${id}.t`);
      const content = u.get(`${id}.c`);
      const content2 = u.get(`${id}.c2`);
      return title || content || content2 ? [{ kind: "title", id, title, content, content2 }] : [];
    }
    default:
      return [];
  }
}

interface WalkCtx {
  budget: { steps: number };
  /** Selections currently being expanded; reaching one again means "back to the menu". */
  ancestors: Set<number>;
}

function walk(s: Script, start: number | null, stops: Set<number>, ctx: WalkCtx): Block[] {
  const out: Block[] = [];
  const seen = new Set<number>();
  let cur = start;
  while (cur !== null && !stops.has(cur) && !seen.has(cur) && !ctx.ancestors.has(cur) && ctx.budget.steps-- > 0) {
    seen.add(cur);
    const a = s.byId.get(cur);
    if (!a) break;

    if (a.type !== "Selection") {
      out.push(...blocksFor(s, a));
      cur = nextOf(s, a);
      continue;
    }

    const opts = optionsOf(a);
    const units = unitMap(a);
    const targets = opts.map((o) => optionTarget(s, a, o));
    const texts = opts.map((_, i) => units.get(`${a.actionId}.${i}`) ?? { key: `${a.actionId}.${i}`, en: "…" });

    if (opts.length <= 1) {
      if (opts.length === 1) {
        out.push({ kind: "choice", id: a.actionId, options: [{ text: texts[0], alt: [], blocks: [] }], converges: true });
      }
      cur = opts.length === 1 ? targets[0] : nextOf(s, a);
      continue;
    }

    const merge = mergeOf(s, a.actionId);
    const deep = ctx.ancestors.size >= MAX_DEPTH;
    const inner: WalkCtx = { budget: ctx.budget, ancestors: new Set(ctx.ancestors).add(a.actionId) };
    const innerStops = merge === null ? stops : new Set(stops).add(merge);
    // Options with the same target share one tab ("A / B") instead of repeating the branch.
    const options: ChoiceOption[] = [];
    const byTarget = new Map<number | null, ChoiceOption>();
    targets.forEach((target, i) => {
      const same = byTarget.get(target);
      if (same) {
        same.alt.push(texts[i]);
        return;
      }
      const option = { text: texts[i], alt: [], blocks: deep || target === merge ? [] : walk(s, target, innerStops, inner) };
      byTarget.set(target, option);
      options.push(option);
    });
    out.push({ kind: "choice", id: a.actionId, options, converges: merge !== null });
    cur = merge;
  }
  return out;
}

/** Drop scene images that are immediately replaced by another scene. */
function collapseScenes(blocks: Block[], top = true): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    if (b.kind === "choice") {
      out.push({ ...b, options: b.options.map((o) => ({ ...o, blocks: collapseScenes(o.blocks, false) })) });
      continue;
    }
    const prev = out[out.length - 1];
    if (b.kind === "scene" && !b.insert && prev?.kind === "scene" && !prev.insert) {
      out[out.length - 1] = b;
    } else if (b.kind === "scene" && prev?.kind === "scene" && prev.image === b.image) {
      continue;
    } else {
      out.push(b);
    }
  }
  // A trailing scene with nothing after it adds nothing. Inside a branch it may set the
  // background for the dialogue after the merge, so keep it there.
  if (top) while (out.length && out[out.length - 1].kind === "scene") out.pop();
  return out;
}

export function buildFlow(actions: RawAction[]): Block[] {
  if (!actions.length) return [];
  const s = makeScript(actions);
  return collapseScenes(walk(s, actions[0].actionId, new Set(), { budget: { steps: MAX_STEPS }, ancestors: new Set() }));
}

/** Every text unit reachable in the rendered flow, in display order. */
export function flowUnits(blocks: Block[], acc: Unit[] = []): Unit[] {
  for (const b of blocks) {
    switch (b.kind) {
      case "line":
        acc.push(b.text);
        break;
      case "caption":
        acc.push(b.text);
        if (b.sub) acc.push(b.sub);
        break;
      case "location":
        if (b.title) acc.push(b.title);
        acc.push(...b.subtitles);
        break;
      case "title":
        [b.title, b.content, b.content2].forEach((x) => x && acc.push(x));
        break;
      case "choice":
        b.options.forEach((o) => {
          acc.push(o.text, ...o.alt);
          flowUnits(o.blocks, acc);
        });
        break;
    }
  }
  return acc;
}

export const flowUnitKeys = (blocks: Block[]): string[] => flowUnits(blocks).map((u) => u.key);
