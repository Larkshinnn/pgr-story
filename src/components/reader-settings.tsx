"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { readSettings, saveSettings, type Settings } from "@/lib/settings";

interface Labels {
  settings: string;
  fontSize: string;
  fontFamily: string;
  showOriginal: string;
  theme: string;
  dark: string;
  light: string;
  close: string;
}

const SIZES = ["s", "m", "l", "xl"] as const;

/** Segmented control following the ARIA radio group pattern (roving tabindex, arrow keys). */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, options.findIndex((o) => o.value === value));
  const onKeyDown = (e: KeyboardEvent) => {
    const last = options.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = current === last ? 0 : current + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = current === 0 ? last : current - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next === null) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-border p-0.5" onKeyDown={onKeyDown}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === current}
          tabIndex={i === current ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-md px-2 py-1 text-sm transition-colors ${
            i === current ? "bg-surface-2 font-semibold text-text" : "text-muted hover:text-text"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** "Aa" button + popover for font size, typeface, original text and theme. */
export function ReaderSettings({ labels, allowOriginal }: { labels: Labels; allowOriginal: boolean }) {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<Settings>({});
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  };

  const toggle = () => {
    if (open) return close(false);
    const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    setS({ ...readSettings(), theme });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('[tabindex="0"], input, button')?.focus();
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const update = (patch: Settings) => setS(saveSettings(patch));

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={labels.settings}
        title={labels.settings}
        className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
      >
        <span aria-hidden="true" className="text-base font-semibold">
          Aa
        </span>
      </button>
      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label={labels.settings}
          className="absolute right-0 top-11 z-40 w-72 space-y-4 rounded-xl border border-border bg-surface p-4 shadow-2xl shadow-black/30"
        >
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted">{labels.fontSize}</div>
            <Segmented
              label={labels.fontSize}
              value={s.size ?? "m"}
              onChange={(size) => update({ size })}
              options={SIZES.map((v) => ({ value: v, label: v.toUpperCase() }))}
            />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted">{labels.fontFamily}</div>
            <Segmented
              label={labels.fontFamily}
              value={s.font ?? "sans"}
              onChange={(font) => update({ font })}
              options={[
                { value: "sans", label: "Sans" },
                { value: "serif", label: "Serif" },
              ]}
            />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted">{labels.theme}</div>
            <Segmented
              label={labels.theme}
              value={s.theme ?? "dark"}
              onChange={(theme) => update({ theme })}
              options={[
                { value: "dark", label: labels.dark },
                { value: "light", label: labels.light },
              ]}
            />
          </div>
          {allowOriginal && (
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
              <span>{labels.showOriginal}</span>
              <input
                type="checkbox"
                checked={!!s.orig}
                onChange={(e) => update({ orig: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => close(true)}
            className="w-full rounded-lg border border-border py-1.5 text-sm text-muted hover:text-text"
          >
            {labels.close}
          </button>
        </div>
      )}
    </div>
  );
}
