import type { SummaryText } from "@/lib/content";
import type { Dict } from "@/lib/i18n";

export function SummaryPanel({ summary, t }: { summary: SummaryText | null; t: Dict }) {
  return (
    <section aria-labelledby="summary-title" className="rounded-xl border border-border bg-surface p-5">
      <h2 id="summary-title" className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted">
        <span className="h-3 w-1 rounded-full bg-accent" aria-hidden="true" />
        {t.summary}
      </h2>
      {!summary ? (
        <p className="text-sm text-muted">{t.noSummary}</p>
      ) : (
        <div className="space-y-4">
          <p className="text-[1.05rem] leading-relaxed">{summary.tldr}</p>

          {summary.characters.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted">{t.characters}</div>
              <ul className="flex flex-wrap gap-1.5">
                {summary.characters.map((c) => (
                  <li key={c} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <details className="group">
            <summary className="cursor-pointer list-none text-sm font-medium text-accent hover:underline [&::-webkit-details-marker]:hidden">
              <span className="inline-block transition-transform group-open:rotate-90" aria-hidden="true">
                ▸
              </span>{" "}
              {t.readFullSummary}
            </summary>
            <div className="mt-4 space-y-5">
              <div className="space-y-3 leading-relaxed">
                {summary.summary.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {summary.events.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-medium text-muted">{t.keyEvents}</div>
                  <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted">
                    {summary.events.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
