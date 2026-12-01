import { getGroup, getRoadmap } from "./api.ts";
import { getChapterMeta } from "@/lib/content";
import type { Lang } from "@/lib/i18n";
import { localized } from "@/lib/names";

/**
 * How the reader got to a chapter, which decides what "next" and "previous" mean:
 * - "roadmap": opened from the reading-order timeline → next/prev follow the roadmap.
 * - "category": opened from a category → next/prev follow that category's chapters.
 */
export type Sequence = "roadmap" | "category";

export function sequenceOf(value: string | string[] | undefined): Sequence {
  return value === "roadmap" ? "roadmap" : "category";
}

/** Query string that keeps the sequence when moving between pages ("" for category). */
export function seqQuery(seq: Sequence): string {
  return seq === "roadmap" ? "?seq=roadmap" : "";
}

export interface SeqEntry {
  id: number;
  groupId: string;
  label: string;
}

/** Translated chapters in the order of the given sequence. */
export async function sequenceChapters(seq: Sequence, groupId: string): Promise<SeqEntry[]> {
  if (seq === "roadmap") {
    const steps = await getRoadmap();
    return steps.flatMap((s) =>
      s.chapters
        .filter((c) => c.translated)
        .map((c) => ({
          id: c.id,
          groupId: c.groupId,
          label: [c.code, c.title].filter(Boolean).join(" "),
        })),
    );
  }
  const r = await getGroup(groupId);
  if (!r.ok) return [];
  return r.data.chapters
    .filter((c) => c.translated)
    .map((c) => ({ id: c.id, groupId, label: c.name }));
}

export function neighbors(list: SeqEntry[], chapterId: number): { prev: SeqEntry | null; next: SeqEntry | null } {
  const i = list.findIndex((e) => e.id === chapterId);
  if (i < 0) return { prev: null, next: null };
  return { prev: list[i - 1] ?? null, next: list[i + 1] ?? null };
}

export function chapterHref(lang: string, seq: Sequence, e: SeqEntry): string {
  return `/${lang}/story/${e.groupId}/${e.id}${seqQuery(seq)}`;
}

/** Display name of a neighbour: roadmap labels are already Indonesian; category names are localized. */
export async function sequenceLabel(lang: Lang, seq: Sequence, e: SeqEntry): Promise<string> {
  if (seq === "roadmap") return e.label;
  const meta = await getChapterMeta(e.id);
  return localized(lang, e.label, meta?.name).name;
}
