import type { Dict } from "@/lib/i18n";

export function LoadError({ t }: { t: Dict }) {
  return (
    <p role="alert" className="rounded-xl border border-border bg-surface p-5 text-muted">
      {t.loadError}
    </p>
  );
}
