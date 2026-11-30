/** Reader preferences kept in localStorage and mirrored as data-* attributes on <html>. */
export interface Settings {
  theme?: "dark" | "light";
  size?: "s" | "m" | "l" | "xl";
  font?: "sans" | "serif";
  orig?: boolean;
}

export const SETTINGS_KEY = "pgr:settings";
export const LAST_READ_KEY = "pgr:last-read";

/** Runs in <head> before first paint so the page never flashes the wrong theme/size. */
export const SETTINGS_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("${SETTINGS_KEY}")||"{}");var d=document.documentElement;d.dataset.theme=s.theme||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");if(s.size&&s.size!=="m")d.dataset.size=s.size;if(s.font==="serif")d.dataset.font="serif";if(s.orig)d.dataset.orig="1";}catch(e){}})();`;

export function readSettings(): Settings {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") as Settings;
  } catch {
    return {};
  }
}

export function applySettings(s: Settings) {
  const d = document.documentElement;
  d.dataset.theme = s.theme ?? (d.dataset.theme === "light" ? "light" : "dark");
  if (s.size && s.size !== "m") d.dataset.size = s.size;
  else delete d.dataset.size;
  if (s.font === "serif") d.dataset.font = "serif";
  else delete d.dataset.font;
  if (s.orig) d.dataset.orig = "1";
  else delete d.dataset.orig;
}

export function saveSettings(patch: Settings): Settings {
  const next = { ...readSettings(), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {}
  applySettings(next);
  return next;
}

export interface LastRead {
  href: string;
  title: string;
  context: string;
}
