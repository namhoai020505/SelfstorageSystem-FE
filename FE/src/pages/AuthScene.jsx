import { useRef, useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Mail,
  Phone,
  Shield,
  Terminal,
  User,
  Warehouse,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLogin } from "../hooks/useLogin";
import { useRegister } from "../hooks/useRegister";
import { useLanguage } from "../context/LanguageContext";
import ThemeSwitcher from "../components/ThemeSwitcher";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { cn } from "@/lib/utils";
import { getDefaultRouteForUser } from "../constants/roles";

const slideVariants = {
  enter: (direction) => ({
    x: direction > 0 ? 24 : -24,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      duration: 0.24,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: (direction) => ({
    x: direction > 0 ? -24 : 24,
    opacity: 0,
    transition: {
      duration: 0.16,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

const INPUT_CLASS =
  "auth-input h-11 w-full rounded-lg border border-zinc-300/90 dark:border-zinc-700/90 bg-zinc-50/80 dark:bg-zinc-950/80 pl-10 pr-4 text-[14px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition focus:border-violet-600 dark:focus:border-violet-400 focus:bg-white dark:focus:bg-zinc-950 focus:ring-2 focus:ring-violet-500/20";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300";

const LOCKER_NODES = [
  { code: "A-101", status: "READY", type: "DRY", active: true },
  { code: "A-102", status: "22°C", type: "WARM", active: true },
  { code: "B-201", status: "LOCKED", type: "PIN", active: false },
  { code: "B-204", status: "-18°C", type: "COLD", active: true },
  { code: "C-301", status: "READY", type: "XL", active: true },
  { code: "C-302", status: "SYNC", type: "LIVE", active: false },
];

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function Spinner({ className = "text-current" }) {
  return (
    <svg className={cn("h-4 w-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export default function AuthScene() {
  const navigate = useNavigate();
  const location = useLocation();
  const { googleLogin } = useAuth();
  const { t } = useLanguage();

  const isRegister = location.pathname.startsWith("/register");
  const direction = isRegister ? 1 : -1;

  const googleHiddenBtnRef = useRef(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");

  useEffect(() => {
    setGoogleError("");
  }, [location.pathname]);

  const handleGoogleCredential = async (idToken) => {
    setGoogleLoading(true);
    setGoogleError("");
    try {
      const res = await googleLogin(idToken);
      const user = res?.data?.user;
      setTimeout(() => {
        navigate(getDefaultRouteForUser(user));
      }, 700);
    } catch (err) {
      setGoogleError(err?.message || "Google sign-in failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    const clientId =
      import.meta.env.VITE_GOOGLE_CLIENT_ID ||
      "128500365753-o0ab9gi875j9n4iiabpe8187hhop51gl.apps.googleusercontent.com";

    const initGsi = () => {
      if (window.google?.accounts?.id) {
        if (window.__gsiInitializedClientId !== clientId) {
          try {
            window.google.accounts.id.initialize({
              client_id: clientId,
              callback: async (response) => {
                if (response?.credential) {
                  await handleGoogleCredential(response.credential);
                }
              },
              auto_select: false,
              cancel_on_tap_outside: true,
            });
            window.__gsiInitializedClientId = clientId;
          } catch (err) {
            console.warn("Google Identity initialization error:", err);
          }
        }

        if (googleHiddenBtnRef.current && !googleHiddenBtnRef.current.hasChildNodes()) {
          try {
            window.google.accounts.id.renderButton(googleHiddenBtnRef.current, {
              type: "standard",
              theme: "outline",
              size: "large",
              width: 320,
            });
          } catch (err) {
            console.warn("Google renderButton error:", err);
          }
        }
      }
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(timer);
          initGsi();
        }
      }, 250);
      return () => clearInterval(timer);
    }
  }, []);

  const handleGoogleBtnClick = () => {
    if (googleLoading) return;
    setGoogleError("");

    if (!window.google?.accounts?.id) {
      setGoogleError(
        t(
          "auth.google_init_error",
          "Google Sign-In đang khởi động. Vui lòng thử lại sau vài giây hoặc kiểm tra kết nối mạng."
        )
      );
      return;
    }

    const nativeBtn =
      googleHiddenBtnRef.current?.querySelector('div[role="button"]') ||
      googleHiddenBtnRef.current?.querySelector('div[tabindex="0"]');

    if (nativeBtn) {
      nativeBtn.click();
    } else {
      const currentOrigin = window.location.origin;
      const altOrigin =
        window.location.hostname === "localhost"
          ? `http://127.0.0.1:${window.location.port || 5174}`
          : `http://localhost:${window.location.port || 5174}`;

      window.google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          setGoogleError(
            t(
              "auth.google_origin_warning",
              `Đăng nhập Google bị chặn: Nguồn truy cập (${currentOrigin}) chưa được cấp quyền trong Google Cloud Console. Hãy thử truy cập bằng ${altOrigin} hoặc đăng nhập trực tiếp bằng Email/Mật khẩu bên dưới.`
            )
          );
        }
      });
    }
  };

  const {
    email: loginEmail,
    setEmail: setLoginEmail,
    password: loginPassword,
    setPassword: setLoginPassword,
    showPassword: showLoginPassword,
    setShowPassword: setShowLoginPassword,
    rememberMe,
    setRememberMe,
    loading: loginLoading,
    errorMessage: loginError,
    successMessage: loginSuccess,
    sessionExpired,
    unverifiedEmail,
    handleSubmit: handleLoginSubmit,
  } = useLogin();

  const {
    fullName,
    setFullName,
    email: registerEmail,
    setEmail: setRegisterEmail,
    phoneNumber,
    setPhoneNumber,
    identityNumber,
    setIdentityNumber,
    password: registerPassword,
    setPassword: setRegisterPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword: showRegisterPassword,
    setShowPassword: setShowRegisterPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    isOtpStep,
    setIsOtpStep,
    otpCode,
    setOtpCode,
    resendCooldown,
    loading: registerLoading,
    otpLoading,
    resendLoading,
    errorMessage: registerError,
    successMessage: registerSuccess,
    handleSubmit: handleRegisterSubmit,
    handleVerifyOtp,
    handleResendOtp,
    openOtpForEmail,
  } = useRegister();

  const hasConfirm = confirmPassword.length > 0;
  const isMatch = hasConfirm && registerPassword === confirmPassword;
  const isMismatch = hasConfirm && registerPassword !== confirmPassword;

  return (
    <div className="auth-aurora relative flex min-h-screen flex-col overflow-x-hidden bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors duration-300">
      {/* Subtle Violet & Emerald Ambient Glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/4 -top-40 h-[440px] w-[440px] rounded-full bg-violet-500/12 blur-[120px] dark:bg-violet-600/15" />
        <div className="absolute -bottom-36 right-1/4 h-[380px] w-[380px] rounded-full bg-emerald-500/10 blur-[120px] dark:bg-emerald-500/10" />
      </div>

      {/* Hidden real GSI container */}
      <div
        ref={googleHiddenBtnRef}
        className="pointer-events-none fixed -top-[1000px] left-0 opacity-0"
        aria-hidden="true"
      />

      {/* Minimal Architectural Header */}
      <header className="auth-topbar relative z-10 flex-shrink-0 border-b border-zinc-200/90 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md select-none">
        <div className="mx-auto flex h-14 max-w-[1140px] items-center justify-between px-4 sm:px-6">
          <Link to="/home" className="flex items-center gap-2.5 transition hover:opacity-90">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white shadow-xs dark:bg-violet-500">
              <Warehouse className="h-4.5 w-4.5" />
            </div>
            <span className="text-[17px] font-extrabold tracking-tight text-zinc-900 dark:text-white">
              G1<span className="text-violet-600 dark:text-violet-400">Vault</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              ONLINE
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Architectural Frame */}
      <main className="auth-main relative z-10 flex flex-1 items-center justify-center px-4 py-6 sm:px-6">
        <div className="auth-layout mx-auto grid w-full max-w-[1040px] grid-cols-1 items-stretch gap-6 md:grid-cols-12">
          {/* LEFT PANEL: Smart Locker Matrix (Visible from md: 768px+) */}
          <section className="auth-showcase hidden md:col-span-5 md:flex flex-col justify-between rounded-2xl border border-zinc-300/80 dark:border-zinc-800 bg-white/75 dark:bg-zinc-900/75 p-6 backdrop-blur-xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-violet-600 dark:text-violet-400">
                  <Terminal className="h-3.5 w-3.5" />
                  [ VAULT_MATRIX // 01 ]
                </span>
                <span>24/7 ACCESS</span>
              </div>

              <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-zinc-900 dark:text-white lg:text-[28px]">
                Không gian lưu trữ an toàn,{" "}
                <span className="text-violet-600 dark:text-violet-400">theo cách hiện đại.</span>
              </h2>

              <p className="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                {t(
                  "auth.tech_subtitle",
                  "Quản lý ô kho thông minh với mã PIN/QR 24/7, giám sát điều kiện bảo quản và đồng bộ hợp đồng theo thời gian thực."
                )}
              </p>

              {/* Simulated Live Locker Matrix */}
              <div className="auth-locker-grid rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-950/90 p-3.5">
                <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <span>SECTOR_GRID</span>
                  <span className="text-emerald-600 dark:text-emerald-400">● TELEMETRY ACTIVE</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {LOCKER_NODES.map((node) => (
                    <div
                      key={node.code}
                      className="auth-locker-item flex items-center justify-between rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-2"
                    >
                      <div>
                        <div className="font-mono text-[12px] font-bold text-zinc-900 dark:text-zinc-100">
                          {node.code}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                          {node.type}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold",
                          node.active
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-violet-500/10 text-violet-700 dark:text-violet-300"
                        )}
                      >
                        {node.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="auth-security mt-5 flex items-center justify-between border-t border-zinc-200/80 dark:border-zinc-800 pt-3.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                JWT + AES-256
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Fingerprint className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                PIN / QR GATE
              </span>
            </div>
          </section>

          {/* RIGHT PANEL: Hardware-Framed Auth Console */}
          <div className="auth-panel-wrap mx-auto w-full max-w-[480px] md:col-span-7 md:max-w-none">
            <motion.section
              layout
              transition={{
                layout: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
              }}
              className="auth-console relative rounded-2xl border border-zinc-300/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 shadow-[0_20px_50px_rgba(0,0,0,0.07)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl"
            >
              {/* Hardware Corner Crosshairs */}
              <span aria-hidden="true" className="pointer-events-none absolute -left-1.5 -top-1.5 font-mono text-[11px] text-violet-500/70 select-none">+</span>
              <span aria-hidden="true" className="pointer-events-none absolute -right-1.5 -top-1.5 font-mono text-[11px] text-violet-500/70 select-none">+</span>
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -left-1.5 font-mono text-[11px] text-violet-500/70 select-none">+</span>
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -right-1.5 font-mono text-[11px] text-violet-500/70 select-none">+</span>

              {/* Hardware Telemetry Bar */}
              <div className="auth-telemetry flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800 px-5 py-2.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-violet-500" />
                  G1-VAULT // AUTH_GATEWAY
                </span>
                <span className="text-emerald-600 dark:text-emerald-400">AES-256</span>
              </div>

              <div className="auth-console-content p-5 sm:p-7">
                {/* Segmented Tab Switcher */}
                <div className="auth-tabs mb-5 flex h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 p-1">
                  <button
                    type="button"
                    onClick={() => navigate("/login")}
                    className={cn(
                      "relative flex h-full flex-1 items-center justify-center rounded-md text-[13px] font-semibold transition-colors cursor-pointer",
                      !isRegister
                        ? "text-zinc-900 dark:text-white"
                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                    )}
                  >
                    {!isRegister && (
                      <motion.div
                        layoutId="auth-tab-pill"
                        className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs ring-1 ring-zinc-200/80 dark:ring-zinc-700"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center justify-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">login</span>
                      {t("auth.sign_in", "Sign In")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate("/register")}
                    className={cn(
                      "relative flex h-full flex-1 items-center justify-center rounded-md text-[13px] font-semibold transition-colors cursor-pointer",
                      isRegister
                        ? "text-zinc-900 dark:text-white"
                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                    )}
                  >
                    {isRegister && (
                      <motion.div
                        layoutId="auth-tab-pill"
                        className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs ring-1 ring-zinc-200/80 dark:ring-zinc-700"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center justify-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">person_add</span>
                      {t("auth.sign_up", "Sign Up")}
                    </span>
                  </button>
                </div>

                {/* Google error banner */}
                {googleError && (
                  <div
                    role="alert"
                    className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/50 p-3 text-[13px] text-red-800 dark:text-red-200"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-red-600 dark:text-red-400">error</span>
                      <span>{googleError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGoogleError("")}
                      className="rounded p-0.5 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50 transition cursor-pointer"
                      aria-label={t("common.close", "Đóng")}
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </div>
                )}

                <AnimatePresence mode="wait" custom={direction} initial={false}>
                  {!isRegister ? (
                    /* ================= SIGN IN VIEW ================= */
                    <motion.div
                      key="signin-scene"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="space-y-4"
                    >
                      <div>
                        <h1 className="text-[22px] font-bold tracking-tight text-zinc-900 dark:text-white">
                          {t("auth.sign_in", "Sign In")}
                        </h1>
                        <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                          {t("auth.welcome_back", "Truy cập hệ thống quản lý & đặt kho thông minh.")}
                        </p>
                      </div>

                      {sessionExpired && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/40 p-3 text-[13px] text-amber-900 dark:text-amber-200"
                        >
                          <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400">warning</span>
                          <span>{t("auth.session_expired", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")}</span>
                        </div>
                      )}

                      {loginError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/40 p-3 text-[13px] text-red-800 dark:text-red-200"
                        >
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-[18px] text-red-600 dark:text-red-400">error</span>
                            <span>{loginError}</span>
                          </div>
                          {unverifiedEmail && (
                            <div className="mt-2.5 flex items-center justify-between border-t border-red-200/80 dark:border-red-500/20 pt-2 text-[12px]">
                              <span>{t("auth.activate_account_prompt", "Kích hoạt tài khoản này?")}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  openOtpForEmail(unverifiedEmail);
                                  navigate("/register");
                                }}
                                className="font-bold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer"
                              >
                                {t("auth.verify_otp_link", "Xác thực mã OTP →")}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {loginSuccess && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-[13px] text-emerald-800 dark:text-emerald-200"
                        >
                          <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">check_circle</span>
                          <span>{loginSuccess}</span>
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          setGoogleError("");
                          handleLoginSubmit(e);
                        }}
                        className="space-y-3.5"
                      >
                        <div>
                          <label htmlFor="login-email" className={LABEL_CLASS}>
                            {t("auth.email_or_username", "Email or Username")}
                          </label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                            <input
                              id="login-email"
                              name="email"
                              type="email"
                              autoComplete="username"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              enterKeyHint="next"
                              required
                              placeholder="operator@g1vault.io"
                              value={loginEmail}
                              onChange={(e) => {
                                if (googleError) setGoogleError("");
                                setLoginEmail(e.target.value);
                              }}
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label htmlFor="login-password" className="text-[12px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                              {t("auth.password", "Password")}
                            </label>
                            <button
                              type="button"
                              className="text-[12px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                            >
                              {t("auth.forgot_password", "Forgot password?")}
                            </button>
                          </div>

                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                            <input
                              id="login-password"
                              name="password"
                              type={showLoginPassword ? "text" : "password"}
                              autoComplete="current-password"
                              enterKeyHint="done"
                              required
                              placeholder="••••••••"
                              value={loginPassword}
                              onChange={(e) => {
                                if (googleError) setGoogleError("");
                                setLoginPassword(e.target.value);
                              }}
                              className={cn(INPUT_CLASS, "pr-10")}
                            />
                            <button
                              type="button"
                              aria-pressed={showLoginPassword}
                              onClick={() => setShowLoginPassword((prev) => !prev)}
                              aria-label={showLoginPassword ? "Hide password" : "Show password"}
                              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                            >
                              {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center pt-0.5">
                          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-zinc-600 dark:text-zinc-300">
                            <input
                              id="login-remember"
                              name="rememberMe"
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="h-4 w-4 rounded accent-violet-600 dark:accent-violet-500"
                            />
                            {t("auth.remember_me", "Remember me")}
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={loginLoading || googleLoading}
                          className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 text-[14px] font-bold text-white shadow-sm transition hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 dark:shadow-[0_0_24px_rgba(139,92,246,0.3)] disabled:opacity-70 cursor-pointer"
                        >
                          {loginLoading ? (
                            <span className="flex items-center justify-center gap-2">
                              <Spinner />
                              {t("auth.signing_in", "Signing in...")}
                            </span>
                          ) : (
                            <>
                              {t("auth.sign_in", "Sign In")}
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      </form>

                      <div className="my-4 flex items-center justify-center gap-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                        <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                        {t("auth.or_continue_with", "or continue with")}
                        <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                      </div>

                      <button
                        type="button"
                        disabled={googleLoading || loginLoading}
                        onClick={handleGoogleBtnClick}
                        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300/90 dark:border-zinc-700 bg-white dark:bg-zinc-950/60 text-[13px] font-semibold text-zinc-800 dark:text-zinc-100 shadow-xs transition hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 cursor-pointer"
                      >
                        {googleLoading ? (
                          <span className="flex items-center justify-center gap-2">
                            <Spinner />
                            {t("auth.connecting_google", "Đang kết nối Google...")}
                          </span>
                        ) : (
                          <>
                            <GoogleIcon />
                            {t("auth.continue_google", "Continue with Google")}
                          </>
                        )}
                      </button>

                      <div className="pt-1 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                        {t("auth.no_account", "Don't have an account?")}{" "}
                        <button
                          type="button"
                          onClick={() => navigate("/register")}
                          className="font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                        >
                          {t("auth.sign_up", "Sign up")}
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    /* ================= SIGN UP / OTP VIEW ================= */
                    <motion.div
                      key="signup-scene"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="space-y-4"
                    >
                      <div>
                        <h1 className="text-[22px] font-bold tracking-tight text-zinc-900 dark:text-white">
                          {isOtpStep
                            ? t("auth.verify_account_title", "Xác thực tài khoản")
                            : t("auth.sign_up", "Đăng ký tài khoản")}
                        </h1>
                        {isOtpStep && (
                          <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                            {t("auth.verify_account_subtitle", "Nhập mã gồm 6 chữ số đã được gửi đến email của bạn")}
                          </p>
                        )}
                      </div>

                      {registerError && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/40 p-3 text-[13px] text-red-800 dark:text-red-200"
                        >
                          <span className="material-symbols-outlined text-[18px] text-red-600 dark:text-red-400">error</span>
                          <span>{registerError}</span>
                        </div>
                      )}

                      {registerSuccess && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-[13px] text-emerald-800 dark:text-emerald-200"
                        >
                          <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">check_circle</span>
                          <span>{registerSuccess}</span>
                        </div>
                      )}

                      {isOtpStep ? (
                        <form onSubmit={handleVerifyOtp} className="space-y-4 text-center">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400">
                            <span className="material-symbols-outlined text-[28px]">mark_email_read</span>
                          </div>

                          <div className="text-[13px] text-zinc-600 dark:text-zinc-300">
                            {t("auth.sent_code_to", "Chúng tôi đã gửi mã xác thực gồm 6 chữ số tới")}{" "}
                            <strong className="text-zinc-900 dark:text-white">{registerEmail}</strong>.
                          </div>

                          <div>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              required
                              maxLength={6}
                              value={otpCode}
                              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                              className="auth-input h-12 w-52 rounded-lg border-2 border-violet-600 dark:border-violet-400 bg-white dark:bg-zinc-950 text-center font-mono text-[24px] font-bold tracking-[0.3em] text-zinc-900 dark:text-white outline-none shadow-xs focus:ring-4 focus:ring-violet-500/20"
                            />
                            <div className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                              {t("auth.code_valid_time", "Mã có hiệu lực trong 10 phút")}
                            </div>
                          </div>

                          <div className="space-y-3 pt-1">
                            <button
                              type="submit"
                              disabled={otpLoading || otpCode.length !== 6}
                              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 text-[14px] font-bold text-white shadow-xs transition hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 disabled:opacity-60 cursor-pointer"
                            >
                              {otpLoading ? (
                                <span className="flex items-center justify-center gap-2">
                                  <Spinner />
                                  {t("auth.verifying", "Đang xác thực...")}
                                </span>
                              ) : (
                                <>
                                  <span className="material-symbols-outlined text-[18px]">verified</span>
                                  {t("auth.verify_and_activate", "Xác thực & Kích hoạt")}
                                </>
                              )}
                            </button>

                            <div className="flex items-center justify-between text-[12px]">
                              <button
                                type="button"
                                onClick={() => setIsOtpStep(false)}
                                className="font-medium text-zinc-500 dark:text-zinc-400 hover:underline cursor-pointer"
                              >
                                {t("auth.back_to_edit", "← Quay lại chỉnh sửa")}
                              </button>

                              <button
                                type="button"
                                disabled={resendLoading || resendCooldown > 0}
                                onClick={handleResendOtp}
                                className="font-semibold text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-50 cursor-pointer"
                              >
                                {resendCooldown > 0
                                  ? `${t("auth.resend_in", "Gửi lại sau")} ${resendCooldown}s`
                                  : resendLoading
                                  ? t("auth.resending", "Đang gửi lại...")
                                  : t("auth.resend_code", "Gửi lại mã")}
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : (
                        <form onSubmit={handleRegisterSubmit} className="space-y-3">
                          <div>
                            <label htmlFor="register-fullname" className={LABEL_CLASS}>
                              {t("auth.full_name", "Full Name")} *
                            </label>
                            <div className="relative">
                              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="register-fullname"
                                name="fullName"
                                type="text"
                                autoComplete="name"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                className={INPUT_CLASS}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label htmlFor="register-email" className={LABEL_CLASS}>
                                {t("auth.email_or_username", "Email Address")} *
                              </label>
                              <div className="relative">
                                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-email"
                                  name="email"
                                  type="email"
                                  autoComplete="email"
                                  autoCorrect="off"
                                  autoCapitalize="none"
                                  spellCheck={false}
                                  required
                                  value={registerEmail}
                                  onChange={(e) => setRegisterEmail(e.target.value)}
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </div>

                            <div>
                              <label htmlFor="register-phone" className={LABEL_CLASS}>
                                {t("auth.phone_number", "Phone Number")} *
                              </label>
                              <div className="relative">
                                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-phone"
                                  name="phone"
                                  type="tel"
                                  autoComplete="tel"
                                  required
                                  value={phoneNumber}
                                  onChange={(e) => setPhoneNumber(e.target.value)}
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </div>
                          </div>

                          <div>
                            <label htmlFor="register-cccd" className={LABEL_CLASS}>
                              {t("auth.identity_number", "Số CCCD")} *
                            </label>
                            <div className="relative">
                              <BadgeCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="register-cccd"
                                name="identityNumber"
                                type="text"
                                inputMode="numeric"
                                required
                                maxLength={12}
                                value={identityNumber}
                                onChange={(e) => setIdentityNumber(e.target.value.replace(/\D/g, ""))}
                                placeholder="9–12 chữ số (không thể sửa sau khi đăng ký)"
                                className={INPUT_CLASS}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label htmlFor="register-password" className={LABEL_CLASS}>
                                {t("auth.password", "Password")} *
                              </label>
                              <div className="relative">
                                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-password"
                                  name="newPassword"
                                  type={showRegisterPassword ? "text" : "password"}
                                  autoComplete="new-password"
                                  required
                                  value={registerPassword}
                                  onChange={(e) => setRegisterPassword(e.target.value)}
                                  className={cn(INPUT_CLASS, "pr-10")}
                                />
                                <button
                                  type="button"
                                  aria-pressed={showRegisterPassword}
                                  onClick={() => setShowRegisterPassword((prev) => !prev)}
                                  aria-label={showRegisterPassword ? "Hide password" : "Show password"}
                                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                                >
                                  {showRegisterPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </div>

                            <div>
                              <label htmlFor="register-confirm-password" className={LABEL_CLASS}>
                                {t("auth.confirm_password", "Confirm Password")} *
                              </label>
                              <div className="relative">
                                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-confirm-password"
                                  name="confirmPassword"
                                  type={showConfirmPassword ? "text" : "password"}
                                  autoComplete="new-password"
                                  required
                                  value={confirmPassword}
                                  onChange={(e) => setConfirmPassword(e.target.value)}
                                  className={cn(
                                    INPUT_CLASS,
                                    "pr-10",
                                    isMismatch && "border-red-400 dark:border-red-500 focus:border-red-500 focus:ring-red-500/20",
                                    isMatch && "border-emerald-500 dark:border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                                  )}
                                />
                                <button
                                  type="button"
                                  aria-pressed={showConfirmPassword}
                                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                                >
                                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </div>
                          </div>

                          <div>
                            <div className="flex gap-1.5 pt-1">
                              <div className={cn("h-1.5 flex-1 rounded-full", registerPassword.length >= 6 ? "bg-violet-600 dark:bg-violet-400" : "bg-zinc-200 dark:bg-zinc-800")} />
                              <div className={cn("h-1.5 flex-1 rounded-full", registerPassword.length >= 8 ? "bg-violet-600 dark:bg-violet-400" : "bg-zinc-200 dark:bg-zinc-800")} />
                              <div className={cn("h-1.5 flex-1 rounded-full", registerPassword.length >= 10 ? "bg-violet-600 dark:bg-violet-400" : "bg-zinc-200 dark:bg-zinc-800")} />
                              <div
                                className={cn(
                                  "h-1.5 flex-1 rounded-full",
                                  isMatch ? "bg-emerald-500" : isMismatch ? "bg-red-500" : "bg-zinc-200 dark:bg-zinc-800"
                                )}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[11px]">
                              <span className="text-zinc-500 dark:text-zinc-400">{t("auth.min_chars", "Tối thiểu 6 ký tự")}</span>
                              {isMismatch && (
                                <span className="font-semibold text-red-600 dark:text-red-400">{t("auth.passwords_must_match", "✕ Mật khẩu phải khớp nhau")}</span>
                              )}
                              {isMatch && (
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{t("auth.passwords_match", "✓ Mật khẩu khớp")}</span>
                              )}
                              {!hasConfirm && (
                                <span className="text-zinc-400 dark:text-zinc-500">{t("auth.passwords_hint", "Mật khẩu xác nhận cần trùng khớp")}</span>
                              )}
                            </div>
                          </div>

                          <div className="pt-0.5">
                            <label className="flex items-start gap-2 text-[12px] text-zinc-600 dark:text-zinc-300 cursor-pointer">
                              <input
                                id="register-terms"
                                name="terms"
                                type="checkbox"
                                required
                                defaultChecked
                                className="mt-0.5 h-4 w-4 rounded accent-violet-600 dark:accent-violet-500"
                              />
                              <span>
                                {t("auth.terms_agreement", "Tôi đồng ý với Điều khoản dịch vụ và Chính sách bảo mật.")}
                              </span>
                            </label>
                          </div>

                          <button
                            type="submit"
                            disabled={registerLoading || googleLoading}
                            className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 text-[14px] font-bold text-white shadow-sm transition hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 disabled:opacity-70 cursor-pointer"
                          >
                            {registerLoading ? (
                              <span className="flex items-center justify-center gap-2">
                                <Spinner />
                                {t("auth.creating_account", "Signing up...")}
                              </span>
                            ) : (
                              t("auth.sign_up", "Sign Up")
                            )}
                          </button>

                          <div className="my-3 flex items-center justify-center gap-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                            <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                            {t("auth.or_continue_with", "hoặc tiếp tục với")}
                            <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                          </div>

                          <button
                            type="button"
                            disabled={googleLoading || registerLoading}
                            onClick={handleGoogleBtnClick}
                            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300/90 dark:border-zinc-700 bg-white dark:bg-zinc-950/60 text-[13px] font-semibold text-zinc-800 dark:text-zinc-100 shadow-xs transition hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 cursor-pointer"
                          >
                            {googleLoading ? (
                              <span className="flex items-center justify-center gap-2">
                                <Spinner />
                                {t("auth.connecting_google", "Đang kết nối Google...")}
                              </span>
                            ) : (
                              <>
                                <GoogleIcon />
                                {t("auth.continue_google", "Continue with Google")}
                              </>
                            )}
                          </button>
                        </form>
                      )}

                      <div className="pt-1 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                        {t("auth.already_have_account", "Đã có tài khoản?")}{" "}
                        <button
                          type="button"
                          onClick={() => navigate("/login")}
                          className="font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                        >
                          {t("auth.sign_in", "Sign in")}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="auth-footer relative z-10 flex-shrink-0 border-t border-zinc-200/90 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-950/80 px-4 py-3 text-[12px] text-zinc-500 dark:text-zinc-400 backdrop-blur-md select-none">
        <div className="mx-auto flex max-w-[1140px] flex-col items-center justify-between gap-2 sm:flex-row">
          <div>
            © 2025 <span className="font-bold text-zinc-900 dark:text-white">G1</span>
            <span className="font-bold text-violet-600 dark:text-violet-400">Vault</span>.{" "}
            {t("auth.all_rights_reserved", "Bảo lưu mọi quyền.")}
          </div>
          <div className="flex items-center gap-3 text-[12px]">
            <Link to="/support" className="transition hover:text-zinc-900 dark:hover:text-white hover:underline">
              {t("auth.help_center", "Trung tâm trợ giúp")}
            </Link>
            <span>•</span>
            <span>{t("auth.terms_service", "Điều khoản dịch vụ")}</span>
            <span>•</span>
            <span>{t("auth.privacy_policy", "Chính sách bảo mật")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
