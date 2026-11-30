"use client";

import { useSyncExternalStore } from "react";
import { saveSettings } from "@/lib/settings";

function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}

const isLight = () => document.documentElement.dataset.theme === "light";

/** Dark/light switch; aria-pressed means the light theme is on. */
export function ThemeToggle({ label }: { label: string }) {
  const light = useSyncExternalStore(subscribe, isLight, () => undefined);
  return (
    <button
      type="button"
      onClick={() => saveSettings({ theme: isLight() ? "dark" : "light" })}
      aria-label={label}
      aria-pressed={light}
      title={label}
      className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
    >
      {/* Moon in dark theme, sun in light theme (pure CSS, so server and client markup match). */}
      <svg viewBox="0 0 24 24" className="h-4 w-4 [html[data-theme=light]_&]:hidden" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="currentColor" />
      </svg>
      <svg viewBox="0 0 24 24" className="hidden h-4 w-4 [html[data-theme=light]_&]:block" aria-hidden="true">
        <circle cx="12" cy="12" r="4" fill="currentColor" />
        <path
          d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
