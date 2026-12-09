/**
 * Restrained geometric Vault Shield assistant mark for Three Knight.
 * Follows DESIGN.md ("The Architectural Vault"): flat Vault Obsidian (#18181B)
 * housing, crisp 1px border, Command Cobalt (#2563EB) shield, and 3 white PIN bolts.
 * Zero SVG gradients, zero decorative gold, zero cartoon illustration.
 */
export default function ChibiKnightAvatar({
  className = "h-9 w-9",
  isThinking = false,
  showShield = true,
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
    >
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="7.5"
        className="fill-[#18181B] stroke-[#27272A] dark:fill-[#18181B] dark:stroke-zinc-700"
        strokeWidth="1.5"
      />
      {showShield ? (
        <>
          <path
            d="M16 5.25L25 8.85V16.1C25 21.35 21.15 25.05 16 26.85C10.85 25.05 7 21.35 7 16.1V8.85L16 5.25Z"
            fill="#2563EB"
          />
          <g className={isThinking ? "motion-safe:animate-pulse" : ""}>
            <rect x="10.5" y="10.8" width="11" height="2.3" rx="1.15" fill="#FFFFFF" />
            <rect x="10.5" y="14.9" width="11" height="2.3" rx="1.15" fill="#FFFFFF" />
            <rect x="12" y="19" width="8" height="2.3" rx="1.15" fill="#FFFFFF" />
          </g>
        </>
      ) : (
        <g className={isThinking ? "motion-safe:animate-pulse" : ""}>
          <path
            d="M16 6.5L23.5 9.5V15.8C23.5 20.2 20.3 23.4 16 25C11.7 23.4 8.5 20.2 8.5 15.8V9.5L16 6.5Z"
            stroke="#2563EB"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="11.5" y="12.2" width="9" height="1.9" rx="0.95" fill="#F4F4F5" />
          <rect x="11.5" y="15.7" width="9" height="1.9" rx="0.95" fill="#F4F4F5" />
          <rect x="13" y="19.2" width="6" height="1.9" rx="0.95" fill="#F4F4F5" />
        </g>
      )}
    </svg>
  );
}
