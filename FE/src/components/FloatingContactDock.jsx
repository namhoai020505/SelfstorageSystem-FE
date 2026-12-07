import { Phone } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { SOCIAL_LINKS } from "../constants/contactLinks";
import { FacebookIcon, ZaloIcon } from "./Footer";

// Compact vertical contact dock pinned at the bottom-right on customer portal pages.
export default function FloatingContactDock() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const actions = [
    {
      key: "zalo",
      href: SOCIAL_LINKS.zalo,
      external: true,
      label: isVi ? "Chat Zalo 24/7" : "Chat on Zalo",
      icon: <ZaloIcon className="h-5 w-5" />,
      hoverClass:
        "hover:border-[#0068FF] hover:bg-[#0068FF] hover:text-white focus-visible:ring-[#0068FF] dark:hover:border-[#0068FF] dark:hover:bg-[#0068FF] dark:hover:text-white",
    },
    {
      key: "facebook",
      href: SOCIAL_LINKS.facebook,
      external: true,
      label: isVi ? "Facebook Three Knight" : "Three Knight Facebook",
      icon: <FacebookIcon className="h-4.5 w-4.5" />,
      hoverClass:
        "hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white focus-visible:ring-[#1877F2] dark:hover:border-[#1877F2] dark:hover:bg-[#1877F2] dark:hover:text-white",
    },
    {
      key: "hotline",
      href: SOCIAL_LINKS.hotlinePrimaryTel,
      external: false,
      label: isVi
        ? `Gọi Hotline ${SOCIAL_LINKS.hotlinePrimary}`
        : `Call Hotline ${SOCIAL_LINKS.hotlinePrimary}`,
      icon: <Phone className="h-4.5 w-4.5" aria-hidden="true" />,
      hoverClass:
        "hover:border-blue-600 hover:bg-blue-600 hover:text-white focus-visible:ring-blue-600 dark:hover:border-blue-500 dark:hover:bg-blue-500 dark:hover:text-white",
    },
  ];

  return (
    <aside
      aria-label={isVi ? "Liên hệ nhanh Three Knight" : "Quick contact Three Knight"}
      className="fixed right-4 bottom-6 z-40"
    >
      <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-zinc-200/90 bg-white/92 p-1.5 shadow-[0_12px_32px_rgba(24,24,27,0.12)] backdrop-blur-md transition-colors dark:border-zinc-800 dark:bg-zinc-900/92 dark:shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
        {actions.map((item) => (
          <div key={item.key} className="group relative flex items-center">
            {/* Desktop hover/focus tooltip */}
            <span
              role="tooltip"
              className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-lg border border-zinc-200 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-md transition-all duration-150 translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100 dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-950 lg:inline-flex"
            >
              {item.label}
            </span>

            <a
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              aria-label={item.label}
              title={item.label}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200/80 bg-zinc-50/90 text-zinc-700 shadow-2xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200 dark:focus-visible:ring-offset-zinc-900 ${item.hoverClass}`}
            >
              {item.icon}
            </a>
          </div>
        ))}
      </div>
    </aside>
  );
}
