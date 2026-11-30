import type { Dict } from "@/lib/i18n";

/** "12%", or "<1%" when something is translated but rounds down to zero. */
function percent(translated: number, total: number): { value: number; label: string } {
  if (!total || !translated) return { value: 0, label: "0%" };
  const exact = (translated / total) * 100;
  return exact < 1 ? { value: 1, label: "<1%" } : { value: Math.floor(exact), label: `${Math.floor(exact)}%` };
}

export function ProgressBar({ translated, total, label }: { translated: number; total: number; label: string }) {
  const p = percent(translated, total);
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuenow={p.value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${p.label} ${label}`}
        aria-label={label}
      >
        <div className="h-full rounded-full bg-ok" style={{ width: `${p.value}%` }} />
      </div>
      <span className="tabular-nums">
        {p.label} {label}
      </span>
    </div>
  );
}

/** Indonesian translation status pill: full, partial (with %), or not yet translated. */
export function StatusBadge({ translated, total, t }: { translated: number; total: number; t: Dict }) {
  if (total > 0 && translated >= total)
    return (
      <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok" title={t.fullyTranslated}>
        <span aria-hidden="true">● ID</span>
        <span className="sr-only">{t.fullyTranslated}</span>
      </span>
    );
  if (translated > 0) {
    const p = percent(translated, total);
    return (
      <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok" title={t.partlyTranslated}>
        <span aria-hidden="true">◐ {p.label}</span>
        <span className="sr-only">
          {t.partlyTranslated}: {p.label}
        </span>
      </span>
    );
  }
  return (
    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted" title={t.englishOnly}>
      <span aria-hidden="true">EN</span>
      <span className="sr-only">{t.englishOnly}</span>
    </span>
  );
}
