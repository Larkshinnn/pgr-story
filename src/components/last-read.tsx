"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LAST_READ_KEY, type LastRead } from "@/lib/settings";

const keyFor = (lang: string) => `${LAST_READ_KEY}:${lang}`;

/** Remembers the episode being read (per language) for "continue reading" on the home page. */
export function ReadTracker({ lang, entry }: { lang: string; entry: LastRead }) {
  useEffect(() => {
    try {
      localStorage.setItem(keyFor(lang), JSON.stringify(entry));
    } catch {}
  }, [lang, entry]);
  return null;
}

export function ContinueReading({ lang, label }: { lang: string; label: string }) {
  const [last, setLast] = useState<LastRead | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(keyFor(lang));
      // Reading browser storage after mount is the point of this component.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setLast(JSON.parse(raw) as LastRead);
    } catch {}
  }, [lang]);
  if (!last) return null;
  return (
    <Link
      href={last.href}
      className="group mb-10 flex items-center gap-4 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent"
    >
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">{label}</div>
        <div className="truncate text-sm text-muted">{last.context}</div>
        <div className="truncate font-medium">{last.title}</div>
      </div>
      <span aria-hidden="true" className="text-xl text-muted transition-transform group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}
