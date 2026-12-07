import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { BrandLogo } from "./BrandLogo";

// Shared minimalist footer aligned with Three Knight & Architectural Vault tokens.
function Footer() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-zinc-200 bg-white px-4 py-5 text-xs text-zinc-600 transition-colors dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
          <Link
            to="/"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 transition-opacity hover:opacity-90"
          >
            <BrandLogo
              size="sm"
              subtitle={isVi ? "Kho tự quản thông minh" : "Smart Self-Storage"}
            />
          </Link>
          <span className="hidden text-zinc-300 sm:inline dark:text-zinc-700" aria-hidden="true">
            ·
          </span>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            © {year} Three Knight. {t("auth.all_rights_reserved", "Bảo lưu mọi quyền.")}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
          <Link
            to="/"
            className="rounded-sm transition-colors hover:text-zinc-950 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
          >
            {isVi ? "Giới thiệu" : "About"}
          </Link>
          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            •
          </span>
          <Link
            to="/units"
            className="rounded-sm transition-colors hover:text-zinc-950 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
          >
            {isVi ? "Thuê ô kho" : "Rent a Unit"}
          </Link>
          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            •
          </span>
          <Link
            to="/support"
            className="rounded-sm transition-colors hover:text-zinc-950 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
          >
            {t("auth.help_center", "Trung tâm trợ giúp")}
          </Link>
          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            •
          </span>
          <Link
            to="/support?topic=terms"
            className="rounded-sm transition-colors hover:text-zinc-950 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
          >
            {t("auth.terms_service", "Điều khoản dịch vụ")}
          </Link>
          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            •
          </span>
          <Link
            to="/support?topic=privacy"
            className="rounded-sm transition-colors hover:text-zinc-950 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
          >
            {t("auth.privacy_policy", "Chính sách bảo mật")}
          </Link>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
