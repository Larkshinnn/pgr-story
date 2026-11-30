"use client";

import { useLayoutEffect } from "react";
import { applySettings, readSettings } from "@/lib/settings";

/**
 * Re-applies saved reader settings to <html>. The inline head script handles the first
 * paint; this covers client-side navigations that re-render the root layout (switching
 * between /id and /en), which would otherwise drop the data-* attributes.
 */
export function SettingsSync() {
  useLayoutEffect(() => {
    const s = readSettings();
    applySettings({ ...s, theme: s.theme ?? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") });
  }, []);
  return null;
}
