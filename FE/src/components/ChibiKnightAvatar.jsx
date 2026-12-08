import { useId } from "react";

/**
 * Custom chibi armored knight mascot SVG for Three Knight self-storage.
 * Matches brand palette: Vault Obsidian (#18181B), Command Cobalt (#2563EB),
 * polished steel armor gradients, gold crest trim, and mini 3-bar vault shield.
 */
export default function ChibiKnightAvatar({
  className = "h-12 w-12",
  isThinking = false,
  showShield = true,
}) {
  const uid = useId().replace(/:/g, "");
  const steelGrad = `tk-steel-${uid}`;
  const steelDarkGrad = `tk-steel-dark-${uid}`;
  const cobaltGrad = `tk-cobalt-${uid}`;
  const goldGrad = `tk-gold-${uid}`;
  const eyeGlow = `tk-eye-${uid}`;

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id={steelGrad} x1="20" y1="14" x2="62" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={steelDarkGrad} x1="24" y1="48" x2="58" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id={cobaltGrad} x1="18" y1="6" x2="64" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={goldGrad} x1="22" y1="16" x2="58" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <radialGradient id={eyeGlow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="60%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </radialGradient>
      </defs>

      {/* Flowing royal cobalt cape behind armor */}
      <path
        d="M23 50C17 55 14 64 16 71C23 73 30 72 34 69H46C50 72 57 73 64 71C66 64 63 55 57 50H23Z"
        fill={`url(#${cobaltGrad})`}
        stroke="#1E293B"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Royal blue knight helmet plume */}
      <path
        d="M39 17C37 10 42 5 50 6C56 7 60 11 58 16C54 14 50 14 47 16C51 16 55 18 56 22C50 20 44 20 39 17Z"
        fill={`url(#${cobaltGrad})`}
        stroke="#1E293B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M44 10C48 9.2 51.5 10.2 53.5 12"
        stroke="#BFDBFE"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Chibi armored torso */}
      <path
        d="M25 53C25 49 30 47 40 47C50 47 55 49 55 53V65C55 69.5 49 72 40 72C31 72 25 69.5 25 65V53Z"
        fill={`url(#${steelDarkGrad})`}
        stroke="#1E293B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Chestplate cobalt sash + gold emblem */}
      <path
        d="M31 51H49V63.5C49 66.2 44.8 68 40 68C35.2 68 31 66.2 31 63.5V51Z"
        fill={`url(#${steelGrad})`}
        stroke="#1E293B"
        strokeWidth="1.8"
      />
      <path d="M40 53.5L45 55.6V59.5C45 62.2 42.8 64.1 40 65.1C37.2 64.1 35 62.2 35 59.5V55.6L40 53.5Z" fill="#2563EB" />
      <rect x="37.4" y="56.7" width="5.2" height="1.2" rx="0.6" fill="#FFFFFF" />
      <rect x="37.4" y="58.9" width="5.2" height="1.2" rx="0.6" fill="#FFFFFF" />
      <rect x="38.2" y="61.1" width="3.6" height="1.2" rx="0.6" fill="#FFFFFF" />

      {/* Rounded shoulder pauldrons */}
      <ellipse cx="24.5" cy="54.5" rx="6.5" ry="5.5" fill={`url(#${steelGrad})`} stroke="#1E293B" strokeWidth="2.1" />
      <ellipse cx="55.5" cy="54.5" rx="6.5" ry="5.5" fill={`url(#${steelGrad})`} stroke="#1E293B" strokeWidth="2.1" />
      <circle cx="24.5" cy="54.5" r="1.4" fill="#F59E0B" />
      <circle cx="55.5" cy="54.5" r="1.4" fill="#F59E0B" />

      {/* Cute waving right gauntlet */}
      <g className={isThinking ? "animate-pulse" : ""}>
        <path
          d="M59 53C63 50 67 45 66 41C65.2 38.5 62 38.8 60.5 41.2L57.5 47"
          fill={`url(#${steelGrad})`}
          stroke="#1E293B"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="64.5" cy="41.5" r="3.2" fill={`url(#${steelGrad})`} stroke="#1E293B" strokeWidth="1.9" />
      </g>

      {/* Big cute chibi knight helmet */}
      <path
        d="M19 35C19 22 27.8 14 40 14C52.2 14 61 22 61 35V42C61 48.2 52.5 52.5 40 52.5C27.5 52.5 19 48.2 19 42V35Z"
        fill={`url(#${steelGrad})`}
        stroke="#1E293B"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Helmet highlight */}
      <path
        d="M25.5 23.5C28.5 19.2 33.8 17 40 17"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Gold knight crest brow band */}
      <path
        d="M21 29.5C26 26.5 33 25.5 40 25.5C47 25.5 54 26.5 59 29.5"
        stroke={`url(#${goldGrad})`}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Mini gold crown / crest diamond on forehead */}
      <path
        d="M40 18.5L43.5 23.8L40 27L36.5 23.8L40 18.5Z"
        fill={`url(#${goldGrad})`}
        stroke="#1E293B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Dark obsidian visor opening */}
      <rect
        x="24.5"
        y="30.5"
        width="31"
        height="15.5"
        rx="7.5"
        fill="#18181B"
        stroke="#1E293B"
        strokeWidth="1.8"
      />

      {/* Glowing chibi eyes inside visor */}
      <g className={isThinking ? "animate-pulse" : ""}>
        <ellipse cx="33.2" cy="37.6" rx="3.3" ry="3.8" fill={`url(#${eyeGlow})`} />
        <ellipse cx="46.8" cy="37.6" rx="3.3" ry="3.8" fill={`url(#${eyeGlow})`} />
        <circle cx="34.4" cy="36.2" r="1.25" fill="#FFFFFF" />
        <circle cx="48.0" cy="36.2" r="1.25" fill="#FFFFFF" />
      </g>

      {/* Friendly LED smile & subtle cheek glow */}
      <path
        d="M36.8 42.3C38 43.7 42 43.7 43.2 42.3"
        stroke="#60A5FA"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="28.3" cy="40.5" r="1.2" fill="#3B82F6" opacity="0.45" />
      <circle cx="51.7" cy="40.5" r="1.2" fill="#3B82F6" opacity="0.45" />

      {/* Helmet side ear guards / rivets */}
      <circle cx="19.5" cy="38.5" r="3" fill={`url(#${steelDarkGrad})`} stroke="#1E293B" strokeWidth="1.8" />
      <circle cx="60.5" cy="38.5" r="3" fill={`url(#${steelDarkGrad})`} stroke="#1E293B" strokeWidth="1.8" />
      <circle cx="19.5" cy="38.5" r="1" fill="#F59E0B" />
      <circle cx="60.5" cy="38.5" r="1" fill="#F59E0B" />

      {/* Mini Three Knight vault shield on left hand */}
      {showShield && (
        <g>
          <path
            d="M17.5 51.5L26.5 55V62.3C26.5 67.6 22.8 71.2 17.5 73C12.2 71.2 8.5 67.6 8.5 62.3V55L17.5 51.5Z"
            fill={`url(#${cobaltGrad})`}
            stroke="#1E293B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="12.5" y="57.2" width="10" height="2" rx="1" fill="#FFFFFF" />
          <rect x="12.5" y="61" width="10" height="2" rx="1" fill="#FFFFFF" />
          <rect x="14" y="64.8" width="7" height="2" rx="1" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
}
