import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  Box,
  Flame,
  KeyRound,
  Lock,
  MapPin,
  Package,
  QrCode,
  RefreshCw,
  Ruler,
  ScanLine,
  Search,
  Snowflake,
  Thermometer,
  X,
} from "lucide-react";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import CustomSelect from "../components/ui/CustomSelect";

// Self-contained architectural SVG fallback if an external storage photo fails to load.
const FALLBACK_UNIT_SVG =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" fill="none">
      <rect width="640" height="400" fill="#18181B"/>
      <rect x="48" y="48" width="544" height="304" rx="12" stroke="#3F3F46" stroke-width="2"/>
      <line x1="48" y1="112" x2="592" y2="112" stroke="#27272A" stroke-width="2"/>
      <line x1="48" y1="176" x2="592" y2="176" stroke="#27272A" stroke-width="2"/>
      <line x1="48" y1="240" x2="592" y2="240" stroke="#27272A" stroke-width="2"/>
      <line x1="48" y1="304" x2="592" y2="304" stroke="#27272A" stroke-width="2"/>
      <rect x="276" y="168" width="88" height="64" rx="8" fill="#27272A" stroke="#52525B" stroke-width="2"/>
      <circle cx="320" cy="196" r="6" fill="#A1A1AA"/>
      <path d="M317 202h6l2 12h-10l2-12z" fill="#A1A1AA"/>
      <text x="320" y="274" text-anchor="middle" fill="#A1A1AA" font-family="Inter, sans-serif" font-size="14" font-weight="600" letter-spacing="2">G1 SELFSTORAGE</text>
    </svg>`
  );

function getPreservationMeta(storageType, isVi) {
  switch (storageType) {
    case "cold":
      return {
        label: isVi ? "Kho lạnh / Đông sâu" : "Cold / Freeze",
        Icon: Snowflake,
      };
    case "warm":
      return {
        label: isVi ? "Kho sưởi ấm" : "Heated Warm",
        Icon: Flame,
      };
    case "climate":
      return {
        label: isVi ? "Kiểm soát nhiệt độ" : "Climate-Controlled",
        Icon: Thermometer,
      };
    case "locker":
      return {
        label: isVi ? "Tủ khóa mini" : "Smart Locker",
        Icon: Lock,
      };
    default:
      return {
        label: isVi ? "Kho hàng khô" : "Dry Storage",
        Icon: Package,
      };
  }
}

function StorageUnitCard({ unit, index, isVi, formatCurrency }) {
  const [imgError, setImgError] = useState(false);
  const { label: typeBadgeLabel, Icon: PreservationIcon } = getPreservationMeta(
    unit.storageType,
    isVi
  );

  const floorText = isVi ? unit.floorVi || unit.floor : unit.floorEn || unit.floor;
  const locationLine = [unit.facilityName, floorText].filter(Boolean).join(" • ");
  const climateLabel = isVi ? unit.climateNoteVi || unit.climateNote : unit.climateNote;
  const detailUrl = `/storage-detail?facilityId=${encodeURIComponent(
    unit.facilityId
  )}&unitId=${encodeURIComponent(unit.id)}`;

  const dimCompact = `${unit.length}×${unit.width}×${unit.heightNum}m`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-all duration-200 hover:border-zinc-300 hover:shadow-[0_10px_28px_rgba(15,23,42,0.07)] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
      {/* 16:10 Media Frame */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-950">
        <img
          src={imgError || !unit.image ? FALLBACK_UNIT_SVG : unit.image}
          alt={`${isVi ? "Ô kho" : "Storage Unit"} ${unit.unitCode}${
            unit.facilityName ? ` - ${unit.facilityName}` : ""
          }`}
          loading={index < 4 ? "eager" : "lazy"}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />

        {/* Subtle bottom vignette strictly for clean visual framing */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/25 to-transparent"
        />

        {/* Top-left: Semantic Status Badge (Available) */}
        <div className="absolute left-3 top-3">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/95 px-2 py-1 text-[11px] font-bold text-emerald-700 backdrop-blur-xs dark:border-emerald-800/80 dark:bg-emerald-950/90 dark:text-emerald-300">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
              aria-hidden="true"
            />
            {isVi ? "Sẵn sàng" : "Available"}
          </span>
        </div>

        {/* Top-right: Preservation Category Tag */}
        <div className="absolute right-3 top-3 max-w-[58%]">
          <span className="inline-flex items-center gap-1 truncate rounded-md border border-white/15 bg-zinc-950/85 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
            <PreservationIcon className="h-3 w-3 shrink-0 text-zinc-300" aria-hidden="true" />
            <span className="truncate">{typeBadgeLabel}</span>
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-zinc-950 tabular-nums dark:text-white">
            {isVi ? `Ô kho ${unit.unitCode}` : `Unit ${unit.unitCode}`}
          </h2>
          {unit.typeCode && (
            <span className="shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              {unit.typeCode}
            </span>
          )}
        </div>

        {/* Branch & Floor/Zone Location */}
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
          <span className="truncate" title={locationLine}>
            {locationLine || (isVi ? "Cơ sở G1 SelfStorage" : "G1 SelfStorage Facility")}
          </span>
        </p>

        {/* Preservation Detail */}
        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <PreservationIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
          <span className="truncate">{climateLabel}</span>
        </p>

        {/* 3-Column Machined Technical Spec Strip */}
        <div className="mb-4 mt-4 grid grid-cols-3 divide-x divide-zinc-200 rounded-xl border border-zinc-200 bg-zinc-50/75 text-center dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="px-2 py-2">
            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {isVi ? "Diện tích" : "Area"}
            </div>
            <div className="mt-0.5 text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
              {unit.areaM2} m²
            </div>
          </div>
          <div className="px-1.5 py-2">
            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {isVi ? "D × R × C" : "L × W × H"}
            </div>
            <div
              className="mt-0.5 truncate text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100"
              title={unit.dimensionFull}
            >
              {dimCompact}
            </div>
          </div>
          <div className="px-2 py-2">
            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {isVi ? "Thể tích" : "Volume"}
            </div>
            <div className="mt-0.5 text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
              {unit.volume}
            </div>
          </div>
        </div>

        {/* Distinct Card Footer: Price + Standard <Link> CTA */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {isVi ? "Giá thuê / tháng" : "Monthly rate"}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1 truncate tabular-nums">
              <span className="text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {formatCurrency(unit.rentPrice)}
              </span>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                /{isVi ? "th" : "mo"}
              </span>
            </div>
          </div>

          <Link
            to={detailUrl}
            state={{ unit }}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-offset-zinc-900"
          >
            <span>{isVi ? "Đặt kho ngay" : "Book Now"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function UnitCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="aspect-[16/10] w-full animate-pulse bg-zinc-200/80 dark:bg-zinc-800" />
      <div className="flex flex-1 flex-col p-4">
        <div className="h-5 w-28 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-2 h-3.5 w-44 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-800/80" />
        <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/70" />
        <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
          <div className="h-6 w-24 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-9 w-24 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

export default function CustomerHome() {
  const { lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";

  const {
    selectedLocation,
    setSelectedLocation,
    selectedType,
    setSelectedType,
    selectedSize,
    setSelectedSize,
    searchKeyword,
    setSearchKeyword,
    resetFilters,
    sortBy,
    setSortBy,
    activeSizeTab,
    setActiveSizeTab,
    locations,
    storageTypes,
    sizeFilters,
    sizeGuideTabs,
    filteredUnits,
    loading,
    error,
    refetch,
  } = useHome();

  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const activeSizeGuide = useMemo(
    () => sizeGuideTabs.find((tab) => tab.id === activeSizeTab) || sizeGuideTabs[1] || sizeGuideTabs[0],
    [sizeGuideTabs, activeSizeTab]
  );

  // Build individual removable filter chips
  const activeFilterChips = useMemo(() => {
    const chips = [];

    if (searchKeyword.trim()) {
      chips.push({
        key: "search",
        label: `${isVi ? "Từ khóa" : "Search"}: "${searchKeyword.trim()}"`,
        onRemove: () => setSearchKeyword(""),
      });
    }

    if (selectedLocation !== "all") {
      const loc = locations.find((l) => l.id === selectedLocation);
      chips.push({
        key: "location",
        label: `${isVi ? "Cơ sở" : "Facility"}: ${loc ? loc.name || loc.label : selectedLocation}`,
        onRemove: () => setSelectedLocation("all"),
      });
    }

    if (selectedType !== "all") {
      const st = storageTypes.find((t) => t.id === selectedType);
      chips.push({
        key: "type",
        label: `${isVi ? "Loại kho" : "Category"}: ${st ? (isVi ? st.desc : st.label) : selectedType}`,
        onRemove: () => setSelectedType("all"),
      });
    }

    if (selectedSize !== "all") {
      const sz = sizeFilters.find((s) => s.id === selectedSize);
      chips.push({
        key: "size",
        label: `${isVi ? "Kích thước" : "Size"}: ${sz ? (isVi ? sz.labelVi : sz.label) : selectedSize}`,
        onRemove: () => setSelectedSize("all"),
      });
    }

    return chips;
  }, [
    searchKeyword,
    selectedLocation,
    selectedType,
    selectedSize,
    locations,
    storageTypes,
    sizeFilters,
    isVi,
    setSearchKeyword,
    setSelectedLocation,
    setSelectedType,
    setSelectedSize,
  ]);

  const isFiltering = activeFilterChips.length > 0;

  const resolvedErrorText =
    error === "LOAD_ERROR"
      ? isVi
        ? "Không thể tải danh sách ô kho. Vui lòng kiểm tra kết nối và thử lại."
        : "Unable to load available storage units. Please check your connection and try again."
      : error;

  const steps = useMemo(
    () => [
      {
        num: "1",
        Icon: QrCode,
        title: isVi ? "Chọn kho & Thanh toán VietQR" : "Select Unit & Pay via VietQR",
        desc: isVi
          ? "Đặt thuê trực tuyến 100%, xác thực CCCD và thanh toán minh bạch."
          : "Book 100% online with verified ID and instant VietQR transfer.",
      },
      {
        num: "2",
        Icon: ScanLine,
        title: isVi ? "Check-in QR Gate Pass" : "QR Gate Pass Check-In",
        desc: isVi
          ? "Quét mã QR tại cơ sở và ký biên bản bàn giao ô kho cùng nhân viên."
          : "Scan your pass on-site and confirm unit condition with staff.",
      },
      {
        num: "3",
        Icon: KeyRound,
        title: isVi ? "Mở khóa mã PIN 24/7" : "24/7 Keyless Personal PIN",
        desc: isVi
          ? "Ra vào kho chủ động bằng mã PIN 6 số riêng tư, chia sẻ cho người ủy quyền."
          : "Access your unit anytime with a 6-digit PIN and authorized members.",
      },
    ],
    [isVi]
  );

  return (
    <div className="relative flex min-h-screen flex-col bg-[#F2F3F5] text-zinc-950 transition-colors dark:bg-[#09090B] dark:text-zinc-100">
      <PageBackground />
      <Header active="rent" />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Page Header */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
              {isVi ? "Tìm & Đặt thuê ô kho thông minh" : "Find & Book Your Storage Unit"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {isVi
                ? "So sánh trực diện diện tích, nhiệt độ bảo quản và giá thuê minh bạch theo tháng. Thanh toán VietQR, nhận kho bằng QR và mở khóa mã PIN 24/7."
                : "Compare unit dimensions, preservation conditions, and transparent monthly rates side by side. Pay via VietQR, check in with QR, and unlock 24/7 with your personal PIN."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSizeGuide((prev) => !prev)}
            aria-expanded={showSizeGuide}
            aria-controls="size-guide-panel"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-900 shadow-xs transition-colors hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-950 cursor-pointer"
          >
            <Ruler className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{isVi ? "Gợi ý chọn kích thước" : "Size Guide"}</span>
          </button>
        </section>

        {/* Collapsible Bilingual Size Guide Panel */}
        {showSizeGuide && activeSizeGuide && (
          <section
            id="size-guide-panel"
            aria-label={isVi ? "Bảng gợi ý kích thước kho" : "Storage size guide"}
            className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                  {isVi ? "Gợi ý chọn kích thước ô kho phù hợp" : "Choose the Right Storage Size"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label={isVi ? "Đóng bảng gợi ý kích thước" : "Close size guide"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5" role="tablist">
              {sizeGuideTabs.map((tab) => {
                const isSelected = tab.id === activeSizeGuide.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveSizeTab(tab.id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                        : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span>{tab.area}</span>
                    <span className="opacity-70">·</span>
                    <span>{isVi ? tab.titleVi.split(" (")[0] : tab.id.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-4 rounded-xl border border-zinc-200 bg-zinc-50/75 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    {isVi ? activeSizeGuide.titleVi : activeSizeGuide.title}
                  </h3>
                  <span className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {activeSizeGuide.dimensions}
                  </span>
                </div>
                <p className="max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isVi ? activeSizeGuide.descVi : activeSizeGuide.desc}
                </p>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {isVi ? "Sức chứa tham khảo: " : "Typical fit: "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    {isVi ? activeSizeGuide.capacityVi : activeSizeGuide.capacityEn}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedSize(activeSizeGuide.id);
                  setShowSizeGuide(false);
                }}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white cursor-pointer"
              >
                <span>
                  {isVi
                    ? `Lọc ô kho cỡ ${activeSizeGuide.area}`
                    : `Filter ${activeSizeGuide.area} Units`}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* Compact 3-Step Online Move-In Strip (Single Flat Divided Container) */}
        <section
          aria-label={isVi ? "Quy trình thuê kho trực tuyến 3 bước" : "3-step online move-in process"}
          className="grid grid-cols-1 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {steps.map(({ num, Icon, title, desc }) => (
            <div key={num} className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-950 dark:text-white">
                  <span className="mr-1.5 font-mono text-blue-600 dark:text-blue-400">
                    {num}.
                  </span>
                  {title}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Search, Multi-Filter Toolbar & Active Filter Chips */}
        <section
          aria-label={isVi ? "Tìm kiếm và lọc ô kho" : "Search and filter storage units"}
          className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* 1. Search Box */}
            <div className="relative sm:col-span-2 lg:col-span-4">
              <label htmlFor="search-units-input" className="sr-only">
                {isVi
                  ? "Tìm ô kho theo mã kho, cơ sở hoặc loại bảo quản"
                  : "Search storage units by code, facility, or category"}
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                aria-hidden="true"
              />
              <input
                id="search-units-input"
                name="searchUnits"
                type="search"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder={
                  isVi
                    ? "Tìm mã kho (A-101), cơ sở, loại bảo quản..."
                    : "Search unit code (A-101), facility, climate..."
                }
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-10 pr-9 text-xs font-medium text-zinc-950 placeholder:text-zinc-500 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-400 dark:focus:border-blue-500 dark:focus:bg-zinc-900 dark:focus:ring-blue-500/25"
              />
              {searchKeyword && (
                <button
                  type="button"
                  onClick={() => setSearchKeyword("")}
                  aria-label={isVi ? "Xóa từ khóa tìm kiếm" : "Clear search"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 2. Facility Location */}
            <div className="lg:col-span-2">
              <CustomSelect
                id="filter-facility"
                ariaLabel={isVi ? "Lọc theo cơ sở kho" : "Filter by facility"}
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
              >
                <option value="all">{isVi ? "Tất cả cơ sở" : "All Facilities"}</option>
                {locations
                  .filter((l) => l.id !== "all")
                  .map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name || loc.label}
                    </option>
                  ))}
              </CustomSelect>
            </div>

            {/* 3. Preservation Category (Deduplicated) */}
            <div className="lg:col-span-2">
              <CustomSelect
                id="filter-category"
                ariaLabel={isVi ? "Lọc theo loại bảo quản" : "Filter by preservation category"}
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
              >
                {storageTypes.map((st) => (
                  <option key={st.id} value={st.id}>
                    {isVi ? st.desc : st.label}
                  </option>
                ))}
              </CustomSelect>
            </div>

            {/* 4. Size Filter */}
            <div className="lg:col-span-2">
              <CustomSelect
                id="filter-size"
                ariaLabel={isVi ? "Lọc theo kích thước" : "Filter by size"}
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
              >
                {sizeFilters.map((sz) => (
                  <option key={sz.id} value={sz.id}>
                    {isVi ? sz.labelVi : sz.label}
                  </option>
                ))}
              </CustomSelect>
            </div>

            {/* 5. Sort By */}
            <div className="sm:col-span-2 lg:col-span-2">
              <CustomSelect
                id="filter-sort"
                ariaLabel={isVi ? "Sắp xếp danh sách ô kho" : "Sort storage units"}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="recommended">{isVi ? "Đề xuất tốt nhất" : "Recommended"}</option>
                <option value="price-asc">{isVi ? "Giá: Thấp → Cao" : "Price: Low → High"}</option>
                <option value="price-desc">{isVi ? "Giá: Cao → Thấp" : "Price: High → Low"}</option>
                <option value="size">{isVi ? "Diện tích: Lớn nhất" : "Area: Largest"}</option>
              </CustomSelect>
            </div>
          </div>

          {/* Removable Active Filter Chips */}
          {isFiltering && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`${isVi ? "Gỡ bộ lọc" : "Remove filter"} ${chip.label}`}
                      className="rounded-sm p-0.5 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Đặt lại tất cả" : "Reset all"}</span>
              </button>
            </div>
          )}
        </section>

        {/* Error Alert with Retry (suppresses empty state below) */}
        {error && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-xs text-red-800 sm:flex-row sm:items-center dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-center gap-2.5 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{resolvedErrorText}</span>
            </div>
            <button
              type="button"
              onClick={refetch}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isVi ? "Thử lại" : "Try Again"}</span>
            </button>
          </div>
        )}

        {/* Results Status Bar */}
        {!error && (
          <div
            aria-live="polite"
            aria-atomic="true"
            className="flex flex-wrap items-center justify-between gap-2 px-0.5"
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
                <span
                  className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"
                  aria-hidden="true"
                />
                {loading
                  ? isVi
                    ? "Đang đồng bộ danh sách ô kho..."
                    : "Syncing available units..."
                  : isVi
                  ? `${filteredUnits.length} ô kho sẵn sàng cho thuê`
                  : `${filteredUnits.length} available storage ${
                      filteredUnits.length === 1 ? "unit" : "units"
                    }`}
              </span>
            </div>

            {!loading && filteredUnits.length > 0 && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {isVi
                  ? "Giá đã hiển thị theo tháng · Nhấn vào từng thẻ để xem mặt bằng & đặt kho"
                  : "Monthly rates in VND · Select any unit to inspect floor plan & reserve"}
              </p>
            )}
          </div>
        )}

        {/* Responsive Storage Unit Grid / Skeletons / Empty State */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <UnitCardSkeleton key={idx} />
            ))}
          </div>
        ) : !error && filteredUnits.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <Search className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-bold text-zinc-950 dark:text-white">
              {isVi ? "Không tìm thấy ô kho phù hợp" : "No matching storage units found"}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {isVi
                ? "Thử chọn cơ sở khác, mở rộng kích thước hoặc đặt lại bộ lọc để xem toàn bộ danh sách ô kho đang trống."
                : "Try selecting another facility, widening your size filter, or resetting filters to browse all available units."}
            </p>
            {isFiltering && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Xem tất cả ô kho" : "View All Units"}</span>
              </button>
            )}
          </div>
        ) : !error ? (
          <section
            aria-label={isVi ? "Danh sách ô kho khả dụng" : "Available storage units"}
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {filteredUnits.map((unit, index) => (
              <StorageUnitCard
                key={unit.id ?? `${unit.facilityId}-${unit.unitCode}-${index}`}
                unit={unit}
                index={index}
                isVi={isVi}
                formatCurrency={formatCurrency}
              />
            ))}
          </section>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
