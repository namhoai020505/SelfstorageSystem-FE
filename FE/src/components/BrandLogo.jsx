import React from "react";

const MARK_SIZE_MAP = {
  sm: "h-7 w-7",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

const WORDMARK_SIZE_MAP = {
  sm: "text-[15px]",
  md: "text-[17px]",
  lg: "text-[20px]",
};

const SUBTITLE_SIZE_MAP = {
  sm: "text-[9.5px]",
  md: "text-[10px]",
  lg: "text-[11px]",
};

/**
 * Geometric SVG emblem for Three Knight:
 * Vault Obsidian (#18181B) rounded square + Command Cobalt (#2563EB) Vault Shield
 * + 3 horizontal white PIN/lock bolts. Crisp from 16px favicon up to 44px headers.
 */
export function BrandMark({ size = "md", theme = "auto", className = "" }) {
  const sizeClass = MARK_SIZE_MAP[size] || MARK_SIZE_MAP.md;
  const rectClass =
    theme === "dark"
      ? "fill-[#18181B] stroke-zinc-700"
      : theme === "light"
      ? "fill-[#18181B] stroke-[#27272A]"
      : "fill-[#18181B] stroke-[#27272A] dark:stroke-zinc-700";

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${sizeClass} ${className}`}
    >
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="7.5"
        className={rectClass}
        strokeWidth="1.5"
      />
      <path
        d="M16 5.25L25 8.85V16.1C25 21.35 21.15 25.05 16 26.85C10.85 25.05 7 21.35 7 16.1V8.85L16 5.25Z"
        fill="#2563EB"
      />
      <rect x="10.5" y="10.8" width="11" height="2.3" rx="1.15" fill="#FFFFFF" />
      <rect x="10.5" y="14.9" width="11" height="2.3" rx="1.15" fill="#FFFFFF" />
      <rect x="12" y="19" width="8" height="2.3" rx="1.15" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Reusable Three Knight Brand Logo supporting:
 * - size: "sm" | "md" | "lg"
 * - iconOnly: true when sidebar is collapsed
 * - subtitle: optional role/tagline ("Smart Self-Storage", "Operations Portal", "Admin Console", "Staff Portal")
 * - theme: "auto" | "dark" | "light"
 */
export function BrandLogo({
  size = "md",
  iconOnly = false,
  subtitle = "",
  theme = "auto",
  showSubtitleOnMobile = false,
  className = "",
  markClassName = "",
}) {
  const wordSize = WORDMARK_SIZE_MAP[size] || WORDMARK_SIZE_MAP.md;
  const subSize = SUBTITLE_SIZE_MAP[size] || SUBTITLE_SIZE_MAP.md;

  const primaryWordClass =
    theme === "dark"
      ? "font-extrabold text-white"
      : theme === "light"
      ? "font-extrabold text-zinc-950"
      : "font-extrabold text-zinc-950 dark:text-white";

  const secondaryWordClass =
    theme === "dark"
      ? "font-semibold text-zinc-300"
      : theme === "light"
      ? "font-semibold text-zinc-600"
      : "font-semibold text-zinc-600 dark:text-zinc-400";

  const subtitleClass =
    theme === "dark"
      ? "text-zinc-400"
      : theme === "light"
      ? "text-zinc-500"
      : "text-zinc-500 dark:text-zinc-400";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <BrandMark size={size} theme={theme} className={markClassName} />
      {!iconOnly && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className={`${wordSize} tracking-tight whitespace-nowrap`}>
            <span className={primaryWordClass}>Three</span>{" "}
            <span className={secondaryWordClass}>Knight</span>
          </span>
          {subtitle && (
            <span
              className={`mt-0.5 truncate font-medium tracking-wide ${subSize} ${subtitleClass} ${
                showSubtitleOnMobile ? "block" : "hidden sm:block"
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export const ThreeKnightMark = BrandMark;
export default BrandLogo;
