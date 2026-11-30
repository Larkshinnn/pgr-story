import type { ChapterMeta } from "./content";
import type { Lang } from "./i18n";

/** Localized display name plus the original (English) name when they differ. */
export function localized(lang: Lang, original: string, translated?: string | null) {
  const name = lang === "id" && translated?.trim() ? translated.trim() : original;
  return { name, original: name !== original ? original : null };
}

export function stageText(lang: Lang, meta: ChapterMeta | null, stageId: number, field: "name" | "description", original = "") {
  return localized(lang, original, meta?.stages?.[String(stageId)]?.[field]);
}

/** Stage code as shown in game ("1_1" -> "1-1", "ER00_1" -> "ER00-1"). */
export const stageCode = (subName?: string) => (subName ?? "").trim().replace(/_/g, "-");
