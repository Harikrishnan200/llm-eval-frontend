import { useSyncExternalStore } from "react";
export type ThemeMode = "light" | "dark" | "system";
const key = "llm-eval.theme";
const valid = (value: unknown): value is ThemeMode =>
  value === "light" || value === "dark" || value === "system";
function read(): ThemeMode {
  try {
    const value = localStorage.getItem(key);
    return valid(value) ? value : "system";
  } catch {
    return "system";
  }
}
let mode = read();
const media = window.matchMedia?.("(prefers-color-scheme: dark)");
let resolved: "light" | "dark";
const listeners = new Set<() => void>();
function apply() {
  resolved = mode === "system" ? (media?.matches ? "dark" : "light") : mode;
  document.documentElement.dataset.theme = resolved;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "dark" ? "#0d1423" : "#f5f7fb");
  listeners.forEach((listener) => listener());
}
apply();
media?.addEventListener("change", apply);
window.addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) {
    mode = read();
    apply();
  }
});
export function setTheme(next: ThemeMode) {
  mode = next;
  try {
    localStorage.setItem(key, next);
  } catch {
    /* Keep choice for this session. */
  }
  apply();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useTheme() {
  const preference = useSyncExternalStore(subscribe, () => mode);
  const theme = useSyncExternalStore(subscribe, () => resolved);
  return { preference, theme, setTheme };
}
