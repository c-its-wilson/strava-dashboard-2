/**
 * Viewer preferences persisted in localStorage and shared across components
 * via useSyncExternalStore (no context provider needed).
 */
import { useCallback, useSyncExternalStore } from "react";
import type { UnitSystem } from "../lib/format.ts";

type Theme = "light" | "dark";

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === "theme" || e.key === "units") cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
function emit() {
  for (const l of listeners) l();
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode etc. - preference just won't persist */
  }
  emit();
}

/* ------------------------------------------------------------------- theme */

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

const THEME_COLORS: Record<Theme, string> = { light: "#f3f4ef", dark: "#0a0c10" };

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  // Browser UI colour (mobile address bar) follows the in-app theme.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = THEME_COLORS[theme];
  }
}

// Follow OS changes until the viewer picks a theme explicitly.
if (typeof window !== "undefined" && window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    const saved = read("theme");
    if (saved !== "light" && saved !== "dark") {
      applyTheme(e.matches ? "dark" : "light");
      emit();
    }
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "theme" && (e.newValue === "light" || e.newValue === "dark")) applyTheme(e.newValue);
  });
}

export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "dark" as Theme);
  const toggle = useCallback(() => {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const apply = () => {
      applyTheme(next);
      write("theme", next);
    };
    if (doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      doc.startViewTransition(apply);
    } else {
      apply();
    }
  }, []);
  return [theme, toggle];
}

/* ------------------------------------------------------------------- units */

function readUnits(): UnitSystem | null {
  const v = read("units");
  return v === "metric" || v === "imperial" ? v : null;
}

/** `fallback` is the athlete's Strava preference, used until the viewer chooses. */
export function useUnits(fallback: UnitSystem): [UnitSystem, (u: UnitSystem) => void] {
  const stored = useSyncExternalStore(subscribe, readUnits, () => null);
  const set = useCallback((u: UnitSystem) => write("units", u), []);
  return [stored ?? fallback, set];
}
