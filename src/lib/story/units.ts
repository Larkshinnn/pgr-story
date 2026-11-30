/**
 * Translatable text units of a story action.
 *
 * This file is shared by the Next.js app (rendering) and the translation scripts
 * (`scripts/*.ts`, run directly by Node's type stripping), so it must stay
 * dependency-free and use only erasable TypeScript syntax.
 *
 * Key scheme (stable, used as keys in content/id/movies/{movieId}.json):
 *   "{actionId}"       Dialog / Dialog3D / AddReview / FullScreenDialog(New) / TextAppear / CenterTips text
 *   "{actionId}.r"     AddReview roleName (narrative caption, not a speaker)
 *   "{actionId}.{i}"   Selection option i
 *   "{actionId}.t"     LeftTitleAppear / Theme title
 *   "{actionId}.s{i}"  LeftTitleAppear subtitle i
 *   "{actionId}.c"     Theme content
 *   "{actionId}.c2"    Theme content2
 */

export interface RawAction {
  actionId: number;
  type: string;
  nextActionId?: number;
  isEnd?: boolean;
  [field: string]: unknown;
}

export interface TextUnit {
  key: string;
  text: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** Formatting tags the reader interprets (see rich-text.ts). Other <...> spans are story text. */
export const FORMAT_TAG = /<\/?(?:i|b|u|s|ud|o|link|color|size|phonetic)(?:=[^<>]*)?>|<para\\>/gi;
const BYTE_ESCAPE = /\{\d{1,3}(?:\|\s*\d{1,3}\s*)+\}/g;

/** Text without formatting tags and byte escapes. */
export const plainText = (text: string): string => text.replace(FORMAT_TAG, "").replace(BYTE_ESCAPE, "");

/** True when some letter remains once formatting is removed (punctuation-only lines stay as-is). */
export function needsTranslation(text: string): boolean {
  return /\p{L}/u.test(plainText(text));
}

/**
 * Stands in for English story text in the published structure (data/story). It is
 * non-empty, so the flow logic still sees the unit, and it is invisible.
 */
export const HIDDEN_TEXT = "⁣";

/** Short stable fingerprint of a source line (FNV-1a, 32-bit hex), used to detect upstream edits. */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const words = (text: string) => plainText(text).toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];

/**
 * AddReview actions are backlog entries that mostly repeat text just shown by another
 * action (TextAppear, FullScreenDialog, ...). Returns the ids of the ones whose words are
 * at least 80% covered by the few text-bearing actions before them.
 */
export function redundantReviewIds(actions: RawAction[]): Set<number> {
  // Published structure carries the answer precomputed (its text is hidden).
  const flagged = actions.filter((a) => typeof a.redundant === "boolean");
  if (flagged.length) return new Set(flagged.filter((a) => a.redundant === true).map((a) => a.actionId));
  const out = new Set<number>();
  const recent: string[][] = [];
  for (const a of actions) {
    const units = textUnits(a);
    if (a.type === "AddReview") {
      const own = words(str(a.dialogContent));
      const seen = new Set(recent.flat());
      if (own.length && own.filter((w) => seen.has(w)).length / own.length >= 0.8) out.add(a.actionId);
      continue;
    }
    if (units.length) {
      recent.push(units.flatMap((u) => words(u.text)));
      if (recent.length > 6) recent.shift();
    }
  }
  return out;
}

/** The units of a transcript that need translating, in order (shared by pipeline scripts). */
export function sourceUnits(actions: RawAction[]): TextUnit[] {
  const skip = redundantReviewIds(actions);
  return actions.flatMap((a) => (skip.has(a.actionId) ? [] : textUnits(a))).filter((u) => needsTranslation(u.text));
}

/** Speaker name of a dialogue action ("" = narration). */
export function speakerOf(action: RawAction): string {
  return action.type === "Dialog" || action.type === "Dialog3D" ? str(action.roleName).trim() : "";
}

/** All text units carried by an action, in display order (empty strings skipped). */
export function textUnits(action: RawAction): TextUnit[] {
  const id = action.actionId;
  const out: TextUnit[] = [];
  const push = (key: string, value: unknown) => {
    const text = str(value);
    if (text.trim()) out.push({ key, text });
  };

  switch (action.type) {
    case "Dialog":
    case "Dialog3D":
    case "FullScreenDialog":
    case "FullScreenDialogNew":
      push(`${id}`, action.dialogContent);
      break;
    case "AddReview":
      push(`${id}.r`, action.roleName);
      push(`${id}`, action.dialogContent);
      break;
    case "TextAppear":
    case "CenterTips":
      push(`${id}`, action.content);
      break;
    case "Selection": {
      const list = Array.isArray(action.selectList) ? action.selectList : [];
      list.forEach((opt, i) => push(`${id}.${i}`, (opt as { dialogContent?: unknown })?.dialogContent));
      break;
    }
    case "LeftTitleAppear": {
      push(`${id}.t`, action.title);
      const subs = Array.isArray(action.subTitles) ? action.subTitles : [];
      subs.forEach((s, i) => push(`${id}.s${i}`, s));
      break;
    }
    case "Theme":
      push(`${id}.t`, action.title);
      push(`${id}.c`, action.content);
      push(`${id}.c2`, action.content2);
      break;
  }
  return out;
}
