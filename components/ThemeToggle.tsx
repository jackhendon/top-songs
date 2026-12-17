"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
import { useHydrated } from "@/lib/useHydrated";

type Theme = "light" | "dark";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function getSystemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function subscribeToSystemTheme(onChange: () => void) {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getStoredTheme(): Theme | null {
  const stored = localStorage.getItem("theme");
  if (stored === "light" || stored === "dark") return stored;
  return null;
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export default function ThemeToggle() {
  const hydrated = useHydrated();
  const systemTheme = useSyncExternalStore<Theme>(
    subscribeToSystemTheme,
    getSystemTheme,
    () => "light",
  );
  // Set when the button is pressed. Until then a saved choice wins, and the
  // system setting is the fallback.
  const [chosen, setChosen] = useState<Theme | null>(null);
  const theme = chosen ?? (hydrated ? getStoredTheme() : null) ?? systemTheme;

  useEffect(() => {
    if (hydrated) applyTheme(theme);
  }, [hydrated, theme]);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setChosen(next);
    localStorage.setItem("theme", next);
  }

  if (!hydrated) return null;

  return (
    <button
      onClick={toggle}
      className="w-9 h-9 flex items-center justify-center rounded-full text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors cursor-pointer"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? (
        <Sun className="w-5 h-5" />
      ) : (
        <Moon className="w-5 h-5" />
      )}
    </button>
  );
}
