import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Headphones,
  Info,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ReceiptText,
  ShieldAlert,
  User,
  Warehouse,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import { useSignalR } from "../context/SignalRContext";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeSwitcher from "./ThemeSwitcher";
import { ADMIN_ROLES, CUSTOMER_ROLES, MANAGER_ROLES, STAFF_ROLES, hasAnyRole } from "../constants/roles";

// Custom geometric SVG brand mark for G1 SelfStorage:
// Architectural storage vault frame + ribbed door lines + Command Cobalt smart-lock core.
export function G1BrandMark({ className = "h-9 w-9" }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        className="fill-zinc-950 stroke-zinc-800 dark:fill-zinc-100 dark:stroke-zinc-300"
        strokeWidth="1.5"
      />
      {/* Vault door outer frame */}
      <rect
        x="7.5"
        y="7.5"
        width="21"
        height="21"
        rx="4"
        className="stroke-zinc-400/70 dark:stroke-zinc-500/80"
        strokeWidth="1.5"
      />
      {/* Architectural horizontal vault shutter seams */}
      <path
        d="M8.5 13H27.5M8.5 18H13.5M22.5 18H27.5M8.5 23H27.5"
        className="stroke-zinc-600/80 dark:stroke-zinc-400/80"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Precision Command Cobalt smart-lock core */}
      <rect
        x="13.5"
        y="13.5"
        width="9"
        height="9"
        rx="2.5"
        className="fill-blue-600 dark:fill-blue-600"
      />
      <circle cx="18" cy="17.2" r="1.4" fill="#FFFFFF" />
      <path
        d="M17.2 18.4H18.8L19.1 20.6H16.9L17.2 18.4Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

const NAV_DEFINITIONS = [
  { key: "about", labelKey: "nav.about", fallbackVi: "Giới thiệu", fallbackEn: "About", to: "/about", style: "soft", icon: Info, isPublic: true },
  { key: "rent", labelKey: "nav.rent", fallbackVi: "Thuê ô kho", fallbackEn: "Rent a Unit", to: "/home", style: "soft", icon: Warehouse, isPublic: true },
  { key: "my-units", labelKey: "nav.my_units", fallbackVi: "Kho của tôi", fallbackEn: "My Units", to: "/my-units", style: "soft", icon: LayoutDashboard, isPublic: false },
  { key: "access", labelKey: "nav.pin_code", fallbackVi: "Mã PIN mở kho", fallbackEn: "PIN Code", to: "/access-control", style: "hard", icon: KeyRound, isPublic: false },
];

const ACTIVE_CLASS = {
  soft: "bg-zinc-100 text-zinc-950 font-semibold dark:bg-zinc-800 dark:text-white",
  hard: "bg-zinc-950 text-white font-semibold dark:bg-zinc-100 dark:text-zinc-950",
};

// Shared top navigation bar used by customer and staff portals.
function Header({ active, showUserBadge = true, hideCustomerNav = false }) {
  const { user, logout, refreshUser } = useAuth();
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);
  const { subscribe } = useSignalR();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveNotice, setLiveNotice] = useState(null);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;
    const unsub = subscribe("NotificationReceived", (payload) => {
      refreshUser?.();
      if (payload?.title || payload?.message) {
        setLiveNotice({
          title: payload.title || (isVi ? "Thông báo mới" : "New Notification"),
          message: payload.message || "",
        });
      }
    });
    return () => unsub();
  }, [user, subscribe, refreshUser, isVi]);

  // Close profile menu or mobile drawer on Escape or outside click
  useEffect(() => {
    if (!menuOpen && !mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    const handleClickOutside = (event) => {
      if (menuOpen && profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen, mobileMenuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate("/login");
  };

  const isStaffRole = hasAnyRole(user?.roles || [], [...ADMIN_ROLES, ...MANAGER_ROLES, ...STAFF_ROLES]);
  const isCustomerOnly =
    Boolean(user) &&
    hasAnyRole(user?.roles || [], CUSTOMER_ROLES) &&
    !hasAnyRole(user?.roles || [], [...ADMIN_ROLES, ...MANAGER_ROLES, ...STAFF_ROLES]);
  const shouldHideCustomerNav = hideCustomerNav || (isStaffRole && (active === "ops" || active === "staff"));

  const handleProtectedNav = (e, item) => {
    setMobileMenuOpen(false);
    if (!item.isPublic && !user) {
      e.preventDefault();
      navigate("/login", { state: { from: { pathname: item.to } } });
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/90 bg-white/92 backdrop-blur-md transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/92">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile drawer button + Geometric G1 Brand */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {!shouldHideCustomerNav && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-customer-nav"
              aria-label={
                mobileMenuOpen
                  ? label("Đóng menu điều hướng", "Close navigation menu")
                  : label("Mở menu điều hướng", "Open navigation menu")
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-950 lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          <Link
            to="/home"
            className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950"
          >
            <G1BrandMark className="h-9 w-9 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
            <div className="flex flex-col leading-none">
              <span className="text-[17px] tracking-tight whitespace-nowrap">
                <span className="font-extrabold text-zinc-950 dark:text-white">Three</span>
                <span className="font-semibold text-zinc-600 dark:text-zinc-400">Knight</span>
              </span>
              <span className="mt-0.5 hidden text-[10px] font-medium tracking-wide text-zinc-500 sm:block dark:text-zinc-400">
                {label("Kho tự quản thông minh", "Smart Self Storage")}
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Desktop Customer Navigation */}
        {!shouldHideCustomerNav && (
          <nav
            aria-label={label("Điều hướng chính", "Primary navigation")}
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_DEFINITIONS.map((item) => {
              const navLabel = t(item.labelKey, isVi ? item.fallbackVi : item.fallbackEn);
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(e) => handleProtectedNav(e, item)}
                  className={`rounded-lg px-3.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 ${isActive
                      ? ACTIVE_CLASS[item.style]
                      : "font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                    }`}
                >
                  {navLabel}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right: Support + Theme + Language + High-Contrast Auth / Profile */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5 text-xs font-semibold">
          {!shouldHideCustomerNav && (
            <Link
              to="/support"
              aria-current={active === "support" ? "page" : undefined}
              className={`hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 lg:inline-flex ${active === "support"
                  ? "bg-zinc-100 font-semibold text-zinc-950 dark:bg-zinc-800 dark:text-white"
                  : "font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                }`}
            >
              <Headphones className="h-4 w-4" aria-hidden="true" />
              <span>{t("nav.support", "Support")}</span>
            </Link>
          )}

          <ThemeSwitcher />
          <LanguageSwitcher />

          {user ? (
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={label("Mở menu tài khoản", "Open account menu")}
                className="flex h-9 items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-2.5 text-zinc-900 shadow-xs transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-950 cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-zinc-950 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-950">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName || "Avatar"} className="h-full w-full object-cover" />
                  ) : (
                    (user.fullName || user.email || "U").charAt(0).toUpperCase()
                  )}
                </div>
                {showUserBadge && (
                  <div className="hidden text-left leading-tight lg:block">
                    <div className="max-w-[130px] truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {user.fullName || user.email?.split("@")[0]}
                    </div>
                  </div>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-[0_12px_28px_rgba(15,23,42,0.12)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
                >
                  <div className="border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
                    <div className="truncate text-xs font-bold text-zinc-950 dark:text-white">
                      {user.fullName || label("Tài khoản", "Account")}
                    </div>
                    <div className="truncate text-[11px] font-normal text-zinc-600 dark:text-zinc-400">
                      {user.email}
                    </div>
                  </div>

                  <div className="border-b border-zinc-100 py-1 dark:border-zinc-800">
                    <Link
                      role="menuitem"
                      to="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      <User className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                      <span>{t("nav.profile", label("Hồ sơ cá nhân", "Profile"))}</span>
                    </Link>

                    {isCustomerOnly && (
                      <>
                        <Link
                          role="menuitem"
                          to="/my-units"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <Warehouse className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.my_units", "My Units")}</span>
                        </Link>
                        <Link
                          role="menuitem"
                          to="/access-control"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <KeyRound className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.pin_code", "PIN Code")}</span>
                        </Link>
                        <Link
                          role="menuitem"
                          to="/billing"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <ReceiptText className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.billing", "Invoices & Payments")}</span>
                        </Link>
                        <Link
                          role="menuitem"
                          to="/support"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <Headphones className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.support", "Support")}</span>
                        </Link>
                      </>
                    )}

                    {hasAnyRole(user?.roles || [], ADMIN_ROLES) && (
                      <Link
                        role="menuitem"
                        to="/admin-overview"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                        <span>{t("nav.admin_dashboard", "Admin Dashboard")}</span>
                      </Link>
                    )}

                    {!hasAnyRole(user?.roles || [], ADMIN_ROLES) &&
                      hasAnyRole(user?.roles || [], MANAGER_ROLES) && (
                        <Link
                          role="menuitem"
                          to="/manager-units"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.manager_ops", "Facility Operations")}</span>
                        </Link>
                      )}
                  </div>

                  <button
                    role="menuitem"
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{t("nav.sign_out", "Sign out")}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/login"
                className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-3.5 text-xs font-semibold text-zinc-950 shadow-xs transition-colors hover:border-zinc-400 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-950"
              >
                {t("nav.sign_in", "Sign in")}
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-blue-500 dark:text-white dark:hover:bg-blue-600 dark:focus-visible:ring-offset-zinc-950"
              >
                {t("nav.register", "Register")}
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer (< 1024px) */}
      {!shouldHideCustomerNav && mobileMenuOpen && (
        <nav
          id="mobile-customer-nav"
          aria-label={label("Menu di động", "Mobile navigation")}
          className="border-t border-zinc-200 bg-white px-4 py-3 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 lg:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {NAV_DEFINITIONS.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(e) => handleProtectedNav(e, item)}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${isActive
                      ? ACTIVE_CLASS[item.style]
                      : "font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
                    }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t(item.labelKey, isVi ? item.fallbackVi : item.fallbackEn)}</span>
                </Link>
              );
            })}

            <Link
              to="/support"
              aria-current={active === "support" ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${active === "support"
                  ? "bg-zinc-100 font-semibold text-zinc-950 dark:bg-zinc-800 dark:text-white"
                  : "font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
                }`}
            >
              <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("nav.support", "Support")}</span>
            </Link>

            {isCustomerOnly && (
              <Link
                to="/billing"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                <ReceiptText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("nav.billing", "Invoices & Payments")}</span>
              </Link>
            )}
          </div>
        </nav>
      )}

      {/* Bilingual Alert 1: Missing Phone / CCCD for Google OAuth customers */}
      {isCustomerOnly && (!user?.phoneNumber || !user?.identityNumber) && (
        <div
          role="alert"
          className="border-t border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>
                {isVi ? (
                  <>
                    Tài khoản của bạn chưa cập nhật đầy đủ <strong>Số điện thoại</strong> và{" "}
                    <strong>Số CCCD</strong>. Vui lòng hoàn tất để đặt kho và check-in.
                  </>
                ) : (
                  <>
                    Your account is missing a verified <strong>Phone Number</strong> and{" "}
                    <strong>National ID (CCCD)</strong>. Please update them to book and check in.
                  </>
                )}
              </span>
            </div>
            <Link
              to="/profile"
              className="rounded-lg bg-amber-700 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-900 dark:bg-amber-400 dark:text-zinc-950 dark:hover:bg-amber-300"
            >
              {label("Cập nhật ngay", "Update Now")}
            </Link>
          </div>
        </div>
      )}

      {/* Bilingual Alert 2: Overdue Rent Debt -> PIN Suspended */}
      {isCustomerOnly && user?.hasOverdueRentDebt && (
        <div
          role="alert"
          className="border-t border-rose-700 bg-rose-600 px-4 py-2.5 text-white dark:bg-rose-700"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2 tabular-nums">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isVi ? (
                  <>
                    <strong>CẢNH BÁO QUÁ HẠN:</strong> Bạn có {user.overdueAgreementCount || 1} hợp đồng quá hạn (
                    <strong>{formatCurrency(user.totalOverdueRentAmount || 0)}</strong>). Mã PIN mở kho đang bị tạm khóa — vui lòng thanh toán để mở lại kho.
                  </>
                ) : (
                  <>
                    <strong>OVERDUE ALERT:</strong> You have {user.overdueAgreementCount || 1} overdue agreement(s) (
                    <strong>{formatCurrency(user.totalOverdueRentAmount || 0)}</strong>). Unit PIN access is temporarily locked — settle now to restore access.
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/my-units"
                className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-50"
              >
                {label("Gia hạn / Thanh toán ngay", "Pay / Renew Now")}
              </Link>
              <Link
                to="/billing"
                className="rounded-lg border border-white/50 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-rose-700"
              >
                {label("Xem hóa đơn", "View Invoices")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Bilingual Alert 3: Negative Deposit Settlement Debt */}
      {isCustomerOnly && user?.hasNegativeDepositDebt && (
        <div
          role="alert"
          className="border-t border-red-700 bg-red-600 px-4 py-2.5 text-white dark:bg-red-700"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2 tabular-nums">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isVi ? (
                  <>
                    <strong>CẢNH BÁO CÔNG NỢ:</strong> Tiền cọc sau nghiệm thu trả kho đang bị âm{" "}
                    <strong>{formatCurrency(user.totalNegativeDebtAmount || 0)}</strong>. Vui lòng thanh toán để tất toán hợp đồng.
                  </>
                ) : (
                  <>
                    <strong>BALANCE DUE:</strong> Your post-inspection deposit balance is negative by{" "}
                    <strong>{formatCurrency(user.totalNegativeDebtAmount || 0)}</strong>. Please settle via VietQR to close your agreement.
                  </>
                )}
              </span>
            </div>
            <Link
              to="/billing"
              className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 transition-colors hover:bg-red-50"
            >
              {label("Thanh toán VietQR ngay", "Pay via VietQR")}
            </Link>
          </div>
        </div>
      )}

      {/* Bilingual Alert 4: SignalR Real-Time Notice */}
      {liveNotice && (
        <div
          role="status"
          className="border-t border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>
                <strong className="font-bold">{liveNotice.title}</strong>
                {liveNotice.message ? ` — ${liveNotice.message}` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/billing"
                onClick={() => setLiveNotice(null)}
                className="rounded-lg bg-amber-700 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-amber-800 dark:bg-amber-400 dark:text-zinc-950 dark:hover:bg-amber-300"
              >
                {label("Xem hóa đơn", "View Invoices")}
              </Link>
              <button
                type="button"
                onClick={() => setLiveNotice(null)}
                className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-amber-900 transition-colors hover:bg-amber-200/70 dark:text-amber-200 dark:hover:bg-amber-900/60 cursor-pointer"
              >
                {label("Đóng", "Dismiss")}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Header;
