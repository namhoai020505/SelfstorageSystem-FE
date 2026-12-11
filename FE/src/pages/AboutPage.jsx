import { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  Package,
  QrCode,
  Ruler,
  ScanLine,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Users,
} from "lucide-react";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";

// Proportional footprint preview dimensions for the geometric Size Guide visualizer.
const SIZE_VISUAL_SCALE = {
  mini: { wPct: 26, hPct: 26, grid: "1.0m × 1.0m" },
  small: { wPct: 44, hPct: 38, grid: "1.5m × 2.0m" },
  medium: { wPct: 60, hPct: 52, grid: "2.0m × 3.0m" },
  large: { wPct: 76, hPct: 68, grid: "2.5m × 4.0m" },
  xlarge: { wPct: 92, hPct: 86, grid: "4.0m × 4.0m" },
};

export default function AboutPage() {
  const { lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#size-guide") {
      const target = document.getElementById("size-guide");
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    }
  }, [hash]);

  const {
    activeSizeTab,
    setActiveSizeTab,
    locations,
    allUnits,
    filteredFacilities,
    sizeGuideTabs,
    loading,
  } = useHome();

  const activeSizeGuide = useMemo(
    () =>
      sizeGuideTabs.find((tab) => tab.id === activeSizeTab) ||
      sizeGuideTabs[1] ||
      sizeGuideTabs[0],
    [sizeGuideTabs, activeSizeTab]
  );

  // Real API-derived metrics for the Hero Hardware Access Console
  const liveHeroSummary = useMemo(() => {
    const branchCount = Math.max(0, locations.length - 1);
    const minRate = allUnits.reduce((min, u) => {
      if (!u.rentPrice || u.rentPrice <= 0) return min;
      return min == null || u.rentPrice < min ? u.rentPrice : min;
    }, null);
    return {
      unitCount: allUnits.length,
      branchCount,
      minRate,
    };
  }, [allUnits, locations]);

  const scrollToSizeGuide = () => {
    const target = document.getElementById("size-guide");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const moveInSteps = useMemo(
    () => [
      {
        num: "1",
        Icon: QrCode,
        title: isVi ? "Đặt online, xác minh CCCD & VietQR" : "Book Online, Verify ID & Pay VietQR",
        desc: isVi
          ? "Chọn ô kho trống trực tuyến 100%, xác nhận SĐT/CCCD và thanh toán tức thì qua VietQR — không cần ra quầy."
          : "Pick an available unit 100% online, confirm phone & CCCD identity, and pay instantly via VietQR with zero counter visit.",
      },
      {
        num: "2",
        Icon: ScanLine,
        title: isVi ? "Check-in QR Gate Pass tại cơ sở" : "On-Site QR Gate Pass Check-In",
        desc: isVi
          ? "Xuất trình mã QR Gate Pass khi đến kho, nhân viên xác thực và hoàn tất biên bản bàn giao minh bạch."
          : "Present your QR Gate Pass on arrival so facility staff can verify your reservation and record the handover report.",
      },
      {
        num: "3",
        Icon: KeyRound,
        title: isVi ? "Mở khóa mã PIN 6 số chủ động 24/7" : "Unlock 24/7 with Personal 6-Digit PIN",
        desc: isVi
          ? "Ra vào ô kho bất cứ lúc nào bằng mã PIN cá nhân, dễ dàng đổi mã hoặc cấp quyền cho người thân và nhân viên."
          : "Access your unit anytime with your private 6-digit keypad PIN, rotate codes, or authorize family and team members.",
      },
    ],
    [isVi]
  );

  const visualScale = SIZE_VISUAL_SCALE[activeSizeGuide?.id] || SIZE_VISUAL_SCALE.small;

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="about" />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6">
        {/* ================================================================
            SECTION 1: BOLD ARCHITECTURAL HERO (THREE KNIGHT)
            ================================================================ */}
        <section className="grid grid-cols-1 items-center gap-8 pb-12 pt-8 sm:pb-16 sm:pt-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Value Proposition + CTAs + Operational Commitments */}
          <div className="lg:col-span-7">
            <h1 className="text-3xl font-extrabold tracking-[-0.03em] leading-[1.12] text-zinc-950 sm:text-4xl lg:text-[2.85rem] dark:text-white">
              {isVi
                ? "Three Knight — Thuê ô kho tự quản số hóa 100%, mở khóa PIN 24/7."
                : "Three Knight — 100% digital self-storage, unlocked by PIN 24/7."}
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-400">
              {isVi
                ? "Nền tảng kho tự quản hiện đại dành cho hộ gia đình và doanh nghiệp tại Việt Nam. So sánh trực diện diện tích, chế độ bảo quản và giá thuê minh bạch theo tháng — đặt kho trực tuyến hoàn toàn không cần qua quầy."
                : "Modern self-storage engineered for urban households and SME merchants in Vietnam. Compare real dimensions, preservation tiers, and transparent monthly VND rates — reserve completely online with zero counter friction."}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/units"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-blue-500 dark:hover:text-white dark:focus-visible:ring-offset-zinc-950"
              >
                <span>{isVi ? "Khám phá ô kho trống" : "Browse Available Units"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={scrollToSizeGuide}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-900 shadow-xs transition-colors hover:border-zinc-400 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-950 cursor-pointer"
              >
                <Ruler className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>{isVi ? "Xem hướng dẫn kích thước" : "Explore Size Guide"}</span>
              </button>
            </div>

            {/* Factual Operational Commitments Strip */}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-zinc-200 pt-5 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                {isVi ? "Thanh toán VietQR tức thì" : "Instant VietQR Payment"}
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                {isVi ? "Check-in mã QR Gate Pass" : "QR Gate Pass Check-In"}
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                {isVi ? "Mở khóa mã PIN 6 số 24/7" : "24/7 6-Digit Personal PIN"}
              </span>
            </div>
          </div>

          {/* Right Column: Machined Smart-Access Vault Console (Live API Data) */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-100 shadow-[0_20px_48px_rgba(15,23,42,0.16)] sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/95">
              {/* Top Console Status Bar */}
              <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span className="text-xs font-semibold text-zinc-200">
                    {isVi ? "Hệ thống đặt kho trực tuyến" : "Online Self-Service Active"}
                  </span>
                </div>
                <span className="rounded-md border border-blue-500/40 bg-blue-500/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-blue-300">
                  {isVi ? "KHÔNG CHÌA 24/7" : "24/7 KEYLESS"}
                </span>
              </div>

              {/* Hardware-Inspired 6-Digit PIN & QR Pass Preview */}
              <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/90 p-4 dark:bg-zinc-950/80">
                <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                    {isVi ? "Mã PIN mở khóa cá nhân" : "Personal Access PIN"}
                  </span>
                  <span className="font-mono text-[10px] text-emerald-400">
                    {isVi ? "ĐANG BẢO VỆ" : "ENCRYPTED"}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-6 gap-2" aria-hidden="true">
                  {["4", "8", "2", "9", "0", "6"].map((digit, idx) => (
                    <div
                      key={idx}
                      className="flex h-10 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-950 font-mono text-sm font-bold text-white tabular-nums"
                    >
                      {idx < 2 ? digit : "•"}
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <QrCode className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
                    {isVi
                      ? "Hỗ trợ QR Gate Pass & Người ủy quyền"
                      : "QR Gate Pass & Authorized Members"}
                  </span>
                </div>
              </div>

              {/* Real-Time API Inventory Snapshot */}
              <div className="mt-4 grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 dark:bg-zinc-950/60">
                  <div className="text-[11px] font-medium text-zinc-400">
                    {isVi ? "Ô kho đang trống" : "Available now"}
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-white">
                    {loading ? "—" : liveHeroSummary.unitCount}
                    <span className="ml-1 text-xs font-medium text-zinc-400">
                      {isVi ? "ô kho" : "units"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    {loading
                      ? isVi
                        ? "Đang đồng bộ..."
                        : "Syncing..."
                      : isVi
                        ? `Tại ${liveHeroSummary.branchCount} cơ sở hoạt động`
                        : `Across ${liveHeroSummary.branchCount} active branches`}
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 dark:bg-zinc-950/60">
                  <div className="text-[11px] font-medium text-zinc-400">
                    {isVi ? "Giá thuê chỉ từ" : "Rates starting from"}
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-white">
                    {loading || liveHeroSummary.minRate == null
                      ? "—"
                      : formatCurrency(liveHeroSummary.minRate)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    {isVi ? "/ tháng · Thanh toán VietQR" : "/ month · VietQR billing"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 2: BENTO GRID — PRESERVATION SOLUTIONS & SMART SECURITY
            ================================================================ */}
        <section
          id="solutions"
          className="scroll-mt-20 border-t border-zinc-200/90 py-14 dark:border-zinc-800/90"
        >
          <div className="max-w-2xl">
            <h2 className="text-xl font-extrabold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
              {isVi
                ? "Giải pháp bảo quản chuyên biệt & An ninh số hóa"
                : "Specialized Preservation & Digital Security"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {isVi
                ? "Từ tủ khóa cá nhân đến kho đông sâu và phòng kiểm soát nhiệt độ — mọi ô kho tại Three Knight đều vận hành trên một hệ thống khóa PIN và quản trị hợp đồng đồng nhất."
                : "From personal dry lockers to sub-zero freeze and dual climate control — every Three Knight unit runs on one unified keyless PIN and agreement lifecycle."}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-6">
            {/* Bento Tile 1 (Wide Anchor): Smart Keyless PIN & Authorized Members */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-white md:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
                <div className="max-w-md">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/35 bg-blue-500/15 text-blue-400">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold tracking-tight text-white">
                    {isVi
                      ? "Kiểm soát ra vào bằng mã PIN 6 số & Phân quyền người thân"
                      : "6-Digit Personal PIN & Authorized Member Access"}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                    {isVi
                      ? "Mở cổng và ô kho 24/7 bằng mã PIN riêng trên điện thoại. Thêm hoặc thu hồi quyền truy cập cho người thân, nhân viên kho bất cứ lúc nào và theo dõi lịch sử ra vào minh bạch."
                      : "Unlock facility gates and your unit 24/7 from your phone. Add or revoke authorized family members or staff anytime with full access audit visibility."}
                  </p>
                </div>

                {/* Compact Access Capability List */}
                <div className="flex shrink-0 flex-col gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/90 p-4 text-xs dark:bg-zinc-950/75">
                  <div className="flex items-center gap-2 text-zinc-200">
                    <KeyRound className="h-4 w-4 text-blue-400" aria-hidden="true" />
                    <span>{isVi ? "Đổi mã PIN 6 số trực tuyến" : "Instant 6-digit PIN rotation"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-zinc-200">
                    <Users className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>{isVi ? "Ủy quyền người thân / nhân viên" : "Share access with members"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-zinc-200">
                    <QrCode className="h-4 w-4 text-zinc-300" aria-hidden="true" />
                    <span>{isVi ? "QR Gate Pass khi nhận & trả kho" : "QR Gate Pass check-in"}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4 text-xs">
                <span className="text-zinc-400">
                  {isVi
                    ? "Biên bản bàn giao & nghiệm thu lưu trữ trực tiếp trên tài khoản khách hàng."
                    : "Digital handover & move-out inspection reports stored directly on your account."}
                </span>
                <Link
                  to="/access-control"
                  className="inline-flex items-center gap-1 font-semibold text-blue-400 transition-colors hover:text-blue-300"
                >
                  <span>{isVi ? "Quản lý mã PIN" : "Manage PIN Access"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Bento Tile 2: Standard Dry Goods Storage */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 md:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                  {isVi ? "Kho hàng khô tiêu chuẩn" : "Ambient Dry Storage"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isVi
                    ? "Không gian khô ráo, sạch sẽ cho đồ nội thất khi sửa nhà, hồ sơ doanh nghiệp và hàng hóa thương mại điện tử."
                    : "Clean, dry units built for home renovations, household furniture, archive documents, and e-commerce stock."}
                </p>
              </div>
              <Link
                to="/units?category=dry"
                className="mt-5 inline-flex items-center gap-1 self-start text-xs font-semibold text-zinc-950 transition-colors hover:text-blue-600 dark:text-zinc-100 dark:hover:text-blue-400"
              >
                <span>{isVi ? "Xem các ô kho khô" : "Browse dry units"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Bento Tile 3: Cold / Deep-Freeze Storage */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 md:col-span-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
                    <Snowflake className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
                    {isVi ? "MÁT / ĐÔNG SÂU" : "CHILLED / FREEZE"}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                  {isVi
                    ? "Kho lạnh & Đông sâu thủy hải sản"
                    : "Cold & Sub-Zero Freeze Storage"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isVi
                    ? "Hỗ trợ dòng kho mát và kho đông sâu chuyên dụng cho thực phẩm tươi sống, thủy hải sản và hàng chuỗi lạnh quy mô vừa và nhỏ."
                    : "Dedicated chilled and sub-zero freeze chambers designed for seafood, fresh goods, and SME cold-chain inventory."}
                </p>
              </div>
              <Link
                to="/units?category=cold"
                className="mt-5 inline-flex items-center gap-1 self-start text-xs font-semibold text-blue-700 transition-colors hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
              >
                <span>{isVi ? "Xem kho lạnh / đông sâu" : "Browse cold & freeze units"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Bento Tile 4: Warm 22°C–26°C & Dual Climate Controlled */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 md:col-span-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Thermometer className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {isVi ? "22°C–26°C / ĐIỀU HÒA" : "22°C–26°C / CLIMATE"}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                  {isVi
                    ? "Kho sưởi ấm (22°C–26°C) & Kiểm soát nhiệt độ kép"
                    : "Heated (22°C–26°C) & Dual Climate Control"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isVi
                    ? "Ổn định nhiệt độ và chống ẩm mốc tối ưu cho thiết bị điện tử, nhạc cụ gỗ, tác phẩm nghệ thuật và hàng giá trị cao."
                    : "Stabilized temperature and humidity protection for electronics, wooden instruments, artwork, and high-value stock."}
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <Link
                  to="/units?category=warm"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 transition-colors hover:text-blue-600 dark:text-zinc-100 dark:hover:text-blue-400"
                >
                  <span>{isVi ? "Xem kho sưởi ấm" : "Browse heated units"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/units?category=climate"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                  <span>{isVi ? "Xem kho kiểm soát nhiệt độ" : "Browse climate units"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 3: 3-STEP ONLINE MOVE-IN & INTERACTIVE SIZE GUIDE
            ================================================================ */}
        <section
          id="size-guide"
          className="scroll-mt-20 space-y-10 border-t border-zinc-200/90 py-14 dark:border-zinc-800/90"
        >
          {/* Part A: 3-Step Move-In Process */}
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
              {isVi ? "Quy trình thuê kho trực tuyến 3 bước" : "3-Step Digital Move-In Process"}
            </h2>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              {isVi
                ? "Mọi đơn đặt kho đều khởi tạo trực tuyến minh bạch — sẵn sàng nhận kho ngay khi đến cơ sở."
                : "Every reservation starts online with clear pricing — ready for smooth on-site handover."}
            </p>

            <div className="mt-6 grid grid-cols-1 divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {moveInSteps.map(({ num, Icon, title, desc }) => (
                <div key={num} className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                      0{num}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-zinc-950 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Part B: Interactive Size Guide (sizeGuideTabs) */}
          {activeSizeGuide && (
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-zinc-950 sm:text-xl dark:text-white">
                      {isVi
                        ? "Bảng tra cứu kích thước & sức chứa ô kho"
                        : "Interactive Storage Size Guide"}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {isVi
                        ? "Chọn mức diện tích để xem kích thước thực tế, sức chứa tham khảo và mở thẳng danh sách ô kho tương ứng."
                        : "Select a floor area to inspect dimensions, typical fit, and open matching available units."}
                    </p>
                  </div>

                  {/* Size Tabs */}
                  <div className="flex flex-wrap gap-1.5" role="tablist">
                    {sizeGuideTabs.map((tab) => {
                      const isSelected = tab.id === activeSizeGuide.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setActiveSizeTab(tab.id)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer ${isSelected
                              ? "border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500 dark:text-white"
                              : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            }`}
                        >
                          <span>{tab.area}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Size Details + Proportional Floor-Footprint Visualizer */}
              <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-12 lg:items-center">
                <div className="space-y-4 lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                      {isVi ? activeSizeGuide.titleVi : activeSizeGuide.title}
                    </h3>
                    <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-xs font-bold text-zinc-800 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                      {activeSizeGuide.dimensions}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {isVi ? activeSizeGuide.descVi : activeSizeGuide.desc}
                  </p>

                  <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">
                      {isVi ? "Sức chứa tham khảo: " : "Recommended capacity: "}
                    </span>
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {isVi ? activeSizeGuide.capacityVi : activeSizeGuide.capacityEn}
                    </span>
                  </div>

                  <Link
                    to={`/units?size=${encodeURIComponent(activeSizeGuide.id)}`}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-zinc-950 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-blue-500 dark:hover:text-white"
                  >
                    <span>
                      {isVi
                        ? `Xem ô kho cỡ ${activeSizeGuide.area}`
                        : `Browse ${activeSizeGuide.area} Units`}
                    </span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                {/* Proportional Blueprint Scale Visualizer */}
                <div className="lg:col-span-5">
                  <div className="vault-architectural-dots relative flex h-56 flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="relative flex h-36 w-full max-w-[240px] items-end justify-start rounded-lg border border-dashed border-zinc-300 p-2 dark:border-zinc-700">
                      <div
                        style={{
                          width: `${visualScale.wPct}%`,
                          height: `${visualScale.hPct}%`,
                        }}
                        className="flex flex-col items-center justify-center rounded-md border-2 border-blue-600 bg-blue-600/12 text-center transition-all duration-300 dark:border-blue-400 dark:bg-blue-500/20"
                      >
                        <span className="font-mono text-xs font-extrabold text-blue-700 tabular-nums dark:text-blue-300">
                          {activeSizeGuide.area}
                        </span>
                      </div>
                      <span className="pointer-events-none absolute right-2 top-1.5 font-mono text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                        {isVi ? "Tỷ lệ so với 16 m²" : "Scale vs 16 m² bay"}
                      </span>
                    </div>
                    <div className="mt-3 font-mono text-[11px] font-semibold text-zinc-600 tabular-nums dark:text-zinc-400">
                      {visualScale.grid} ({activeSizeGuide.area})
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ================================================================
            SECTION 4: LIVE FACILITY BRANCH NETWORK (THREE KNIGHT)
            ================================================================ */}
        {!loading && filteredFacilities.length > 0 && (
          <section
            id="facilities"
            className="scroll-mt-20 border-t border-zinc-200/90 py-14 dark:border-zinc-800/90"
          >
            <div className="max-w-2xl">
              <h2 className="text-xl font-extrabold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
                {isVi ? "Hệ thống cơ sở kho Three Knight" : "Three Knight Facility Network"}
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                {isVi
                  ? "Chọn cơ sở gần bạn nhất để mở ngay danh sách các ô kho đang sẵn sàng cho thuê."
                  : "Pick the nearest facility to jump directly to available storage units at that branch."}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredFacilities.map((facility) => {
                const isAvailable = (facility.availableCount ?? 0) > 0;
                return (
                  <article
                    key={facility.id}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                            <Building2 className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                              {facility.name}
                            </h3>
                            {facility.badge && (
                              <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                                {facility.badge}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums ${isAvailable
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300"
                              : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300"
                            }`}
                        >
                          {isAvailable
                            ? isVi
                              ? `Còn ${facility.availableCount} ô`
                              : `${facility.availableCount} open`
                            : isVi
                              ? "Hết chỗ"
                              : "Full"}
                        </span>
                      </div>

                      {facility.address && (
                        <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500"
                            aria-hidden="true"
                          />
                          <span>{facility.address}</span>
                        </p>
                      )}

                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                        <Clock
                          className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500"
                          aria-hidden="true"
                        />
                        <span>
                          {isVi ? "Giờ mở cửa: " : "Hours: "}
                          {facility.openingHours}
                        </span>
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
                      <div className="tabular-nums">
                        <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                          {isVi ? "Giá từ" : "Starting from"}
                        </div>
                        <div className="text-sm font-extrabold text-zinc-950 dark:text-white">
                          {facility.fromValue != null
                            ? `${formatCurrency(facility.fromValue)}/${isVi ? "th" : "mo"}`
                            : "—"}
                        </div>
                      </div>

                      {isAvailable ? (
                        <Link
                          to={`/units?facility=${encodeURIComponent(facility.locationId)}`}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-900 transition-colors hover:border-zinc-300 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <span>{isVi ? "Xem ô kho" : "View Units"}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500">
                          {isVi ? "Hết ô trống" : "No Units"}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
