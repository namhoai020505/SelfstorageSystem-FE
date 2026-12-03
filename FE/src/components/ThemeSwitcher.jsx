import { useState, useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export default function ThemeSwitcher({ className = "" }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  // Default strictly to Light Mode (#F2F3F5 canvas, #FFFFFF cards, #18181B ink)
  // unless the user explicitly opted into Night Shift mode in localStorage.
  const [theme, setTheme] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("theme");
      if (saved === "dark" || saved === "light") return saved;
    }
    return "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const isDark = theme === "dark";
  const actionLabel = isDark
    ? isVi
      ? "Chuyển sang chế độ Sáng"
      : "Switch to Light Mode"
    : isVi
    ? "Chuyển sang chế độ Trực đêm (Tối)"
    : "Switch to Night Shift Mode";

  return (
    <button
      id="theme-switcher-btn"
      type="button"
      onClick={toggleTheme}
      aria-label={actionLabel}
      title={actionLabel}
      aria-pressed={isDark}
      className={`relative inline-flex h-9 w-9 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 shadow-xs transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-offset-zinc-950 cursor-pointer ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-zinc-100" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-zinc-700" aria-hidden="true" />
      )}
    </button>
  );
}
