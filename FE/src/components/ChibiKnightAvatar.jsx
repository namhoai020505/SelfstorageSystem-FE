/**
 * Restrained geometric Vault Bastion assistant mark for Three Knight.
 * Matches BrandLogo.jsx ("The Architectural Vault"): Vault Obsidian (#18181B)
 * housing, crisp border, Night Ink (#F4F4F5) monoliths, and Command Cobalt (#3B82F6) core.
 */
export default function ChibiKnightAvatar({
  className = "h-9 w-9",
  isThinking = false,
  showShield = true,
}) {
  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
    >
      <rect
        x="4"
        y="4"
        width="248"
        height="248"
        rx="56"
        className="fill-[#18181B] stroke-[#27272A] dark:fill-[#18181B] dark:stroke-zinc-700"
        strokeWidth="8"
      />
      <g transform="translate(36 36) scale(0.71875)">
        <path
          fill={showShield ? "#F4F4F5" : "#D4D4D8"}
          d="M52 36 H76 V180 L32 136 V56 Z"
        />
        <path
          fill={showShield ? "#F4F4F5" : "#D4D4D8"}
          d="M180 36 H204 L224 56 V136 L180 180 Z"
        />
        <path
          fill="#3B82F6"
          className={isThinking ? "motion-safe:animate-pulse" : ""}
          d="M96 36 H160 V200 L128 232 L96 200 Z"
        />
      </g>
    </svg>
  );
}
