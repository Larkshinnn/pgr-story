"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/** Commandant's choice with branching dialogue: one tab per option (ARIA tabs pattern). */
export function ChoiceBlock({ label, options }: { label: string; options: { label: ReactNode; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const last = options.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = i === last ? 0 : i + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = i === 0 ? last : i - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
      <div className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div role="tablist" aria-label={label} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {options.map((o, i) => (
          <button
            key={i}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${base}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`rounded-lg border px-3 py-1.5 text-left text-[0.92em] leading-snug transition-colors ${
              i === active
                ? "border-accent bg-accent-soft text-text"
                : "border-border text-muted hover:border-muted hover:text-text"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {options.map((o, i) => (
        <div
          key={i}
          role="tabpanel"
          id={`${base}-panel-${i}`}
          aria-labelledby={`${base}-tab-${i}`}
          hidden={i !== active}
          className="mt-4 space-y-5"
        >
          {o.content}
        </div>
      ))}
    </div>
  );
}
