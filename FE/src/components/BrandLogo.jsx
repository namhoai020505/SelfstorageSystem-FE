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
 * Geometric SVG emblem for Three Knight — "Vault Bastion":
 * Three flush-top architectural monolith pillars converging along a 45° beveled
 * fortress shield silhouette, with a Command Cobalt central vault core and
 * uniform 20u negative-space channels on a 256x256 integer grid.
 *
 * - variant="bare": open architectural mark for horizontal lockups (Header, Footer, Auth, Sidebar)
 * - variant="tile": 22%-radius Vault Obsidian square container for collapsed sidebar & app icons
 */
export function BrandMark({ size = "md", theme = "auto", variant = "bare", className = "" }) {
  const sizeClass = MARK_SIZE_MAP[size] || MARK_SIZE_MAP.md;

  if (variant === "tile") {
    const tileClass =
      theme === "dark"
        ? "fill-[#18181B] stroke-zinc-700"
        : theme === "light"
        ? "fill-[#18181B] stroke-[#27272A]"
        : "fill-[#18181B] stroke-[#27272A] dark:stroke-zinc-700";

    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`shrink-0 ${sizeClass} ${className}`}
      >
        <rect
          x="4"
          y="4"
          width="248"
          height="248"
          rx="56"
          className={tileClass}
          strokeWidth="8"
        />
        <g transform="translate(36 36) scale(0.71875)">
          <path fill="#F4F4F5" d="M52 36 H76 V180 L32 136 V56 Z" />
          <path fill="#F4F4F5" d="M180 36 H204 L224 56 V136 L180 180 Z" />
          <path fill="#3B82F6" d="M96 36 H160 V200 L128 232 L96 200 Z" />
        </g>
      </svg>
    );
  }

  const pillarClass =
    theme === "dark"
      ? "fill-[#F4F4F5]"
      : theme === "light"
      ? "fill-[#18181B]"
      : "fill-[#18181B] dark:fill-[#F4F4F5]";

  const coreClass =
    theme === "dark"
      ? "fill-[#3B82F6]"
      : theme === "light"
      ? "fill-[#2563EB]"
      : "fill-[#2563EB] dark:fill-[#3B82F6]";

  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${sizeClass} ${className}`}
    >
      <path className={pillarClass} d="M52 36 H76 V180 L32 136 V56 Z" />
      <path className={pillarClass} d="M180 36 H204 L224 56 V136 L180 180 Z" />
      <path className={coreClass} d="M96 36 H160 V200 L128 232 L96 200 Z" />
    </svg>
  );
}

/**
 * Reusable Three Knight Brand Logo supporting:
 * - size: "sm" | "md" | "lg"
 * - iconOnly: true when sidebar is collapsed (automatically uses the compact "tile" variant)
 * - subtitle: optional role/tagline ("Smart Self-Storage", "Operations Portal", "Admin Console", "Staff Portal")
 * - theme: "auto" | "dark" | "light"
 */
export function BrandLogo({
  size = "md",
  iconOnly = false,
  subtitle = "",
  theme = "auto",
  markVariant,
  showSubtitleOnMobile = false,
  className = "",
  markClassName = "",
}) {
  const wordSize = WORDMARK_SIZE_MAP[size] || WORDMARK_SIZE_MAP.md;
  const subSize = SUBTITLE_SIZE_MAP[size] || SUBTITLE_SIZE_MAP.md;
  const resolvedVariant = markVariant || (iconOnly ? "tile" : "bare");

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
      <BrandMark size={size} theme={theme} variant={resolvedVariant} className={markClassName} />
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
