import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  RefreshCw,
  Users,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import { useManagerFacility } from "../context/ManagerFacilityContext";

const RESULT_FILTERS = [
  { value: "granted_and_denied", label: "Mặc định (Granted + Denied)" },
  { value: "granted", label: "Chỉ Granted" },
  { value: "denied", label: "Chỉ Denied" },
  { value: "error", label: "Chỉ Error" },
];

const RANGE_PRESETS = [
  { days: 7, label: "7 ngày" },
  { days: 30, label: "30 ngày" },
  { days: 90, label: "90 ngày" },
];

function toDateInputValue(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildPresetRange(days) {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86400000);
  return {
    fromDate: toDateInputValue(from),
    toDate: toDateInputValue(to),
  };
}

export default function PeakAccessHoursPanel({
  mode = "manager", // "operations" | "manager"
  defaultFacilityId,
  collapsible = false,
  defaultExpanded = true,
  showShiftCta = true,
  title = "Thống kê giờ cao điểm & Đối chiếu nhân sự trực",
}) {
  const navigate = useNavigate();
  const { facilities, facilityId: contextFacilityId, setFacilityId } = useManagerFacility();

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [chartMode, setChartMode] = useState("access"); // "access" | "counter"

  const initialPreset = useMemo(() => buildPresetRange(30), []);
  const [selectedPresetDays, setSelectedPresetDays] = useState(30);
  const [fromDate, setFromDate] = useState(initialPreset.fromDate);
  const [toDate, setToDate] = useState(initialPreset.toDate);
  const [resultFilter, setResultFilter] = useState("granted_and_denied");

  // Facility selection: Operations defaults to "" (system-wide); Manager defaults to active facility
  const [selectedFacilityId, setSelectedFacilityId] = useState(() => {
    if (defaultFacilityId !== undefined) return defaultFacilityId ? String(defaultFacilityId) : "";
    return mode === "operations" ? "" : contextFacilityId ? String(contextFacilityId) : "";
  });

  // Sync manager defaultFacilityId when switching facility via FacilitySwitcher
  useEffect(() => {
    if (mode === "manager" && defaultFacilityId !== undefined) {
      setSelectedFacilityId(defaultFacilityId ? String(defaultFacilityId) : "");
    }
  }, [mode, defaultFacilityId]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ctaWarning, setCtaWarning] = useState("");

  const loadAnalytics = useCallback(async () => {
    if (!expanded) return;
    if (fromDate && toDate && fromDate >= toDate) {
      setError("Thời gian kết thúc (Đến ngày) phải lớn hơn thời gian bắt đầu (Từ ngày).");
      return;
    }

    setLoading(true);
    setError("");
    setCtaWarning("");
    try {
      const params = {
        result: resultFilter,
      };
      if (selectedFacilityId) {
        params.facilityId = Number(selectedFacilityId);
      }
      if (fromDate) {
        params.from = `${fromDate}T00:00:00Z`;
      }
      if (toDate) {
        params.to = `${toDate}T23:59:59Z`;
      }
      const res = await operationsApi.getPeakAccessHours(params);
      setData(res);
    } catch (err) {
      setError(err?.message || "Không thể tải thống kê giờ cao điểm.");
    } finally {
      setLoading(false);
    }
  }, [expanded, fromDate, toDate, resultFilter, selectedFacilityId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleSelectPreset = (days) => {
    const next = buildPresetRange(days);
    setSelectedPresetDays(days);
    setFromDate(next.fromDate);
    setToDate(next.toDate);
  };

  const handleOpenShiftScheduling = () => {
    if (!selectedFacilityId) {
      if (mode === "operations") {
        setCtaWarning("Vui lòng chọn 1 cơ sở cụ thể ở bộ lọc trên trước khi chuyển sang bảng phân ca.");
        return;
      }
    }
    if (selectedFacilityId) {
      setFacilityId?.(Number(selectedFacilityId));
      navigate(`/manager-shifts?facilityId=${encodeURIComponent(selectedFacilityId)}`);
      return;
    }
    navigate("/manager-shifts");
  };

  const slots = data?.slots || [];
  const showErrorCol = resultFilter === "error";

  const maxBarValue = useMemo(() => {
    if (!slots.length) return 1;
    const vals = slots.map((s) =>
      chartMode === "access"
        ? Number(s.totalEvents || 0)
        : Number(s.checkInCount || 0) + Number(s.checkOutCount || 0)
    );
    return Math.max(...vals, 1);
  }, [slots, chartMode]);

  const timezoneLabel =
    data?.effectiveTimezone === "per_facility"
      ? "Theo giờ từng cơ sở (per_facility)"
      : data?.effectiveTimezone || "Asia/Ho_Chi_Minh";

  const understaffedSlots = useMemo(
    () =>
      slots.filter(
        (s) =>
          (Number(s.totalEvents || 0) > 0 ||
            Number(s.checkInCount || 0) > 0 ||
            Number(s.checkOutCount || 0) > 0) &&
          Number(s.shiftAssignmentCount || 0) === 0
      ),
    [slots]
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/60">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
            <BarChart3 size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 truncate">{title}</h2>
              {data?.effectiveTimezone && (
                <span
                  title={
                    data.effectiveTimezone === "per_facility"
                      ? "Mỗi cơ sở được quy đổi theo múi giờ riêng trước khi cộng vào 6 khung 4 giờ."
                      : `Khung giờ được tính theo múi giờ ${data.effectiveTimezone} (không dịch theo múi giờ trình duyệt).`
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 border border-indigo-200"
                >
                  <Globe size={11} />
                  {timezoneLabel}
                </span>
              )}
              {understaffedSlots.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                  <AlertTriangle size={11} />
                  {understaffedSlots.length} khung giờ thiếu nhân sự
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              6 khung 4 giờ chuẩn (00:00–24:00): lưu lượng ra/vào cửa (access_events) &amp; tải bàn giao tại quầy (Check-in / Check-out) so với ca trực thực tế.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {showShiftCta && (
            <button
              type="button"
              onClick={handleOpenShiftScheduling}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer"
            >
              <CalendarClock size={14} />
              <span>Điều chỉnh phân ca</span>
            </button>
          )}
          {expanded && (
            <button
              type="button"
              onClick={loadAnalytics}
              disabled={loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
              title="Làm mới thống kê"
            >
              <RefreshCw size={14} className={loading ? "animate-spin text-blue-600" : ""} />
            </button>
          )}
          {collapsible && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span>{expanded ? "Thu gọn" : "Mở rộng"}</span>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-5 space-y-5">
          {/* Filters Bar */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              {/* Facility selector */}
              {(mode === "operations" || facilities.length > 1) && (
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-600">Cơ sở</span>
                  <select
                    value={selectedFacilityId}
                    onChange={(e) => {
                      setCtaWarning("");
                      setSelectedFacilityId(e.target.value);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">
                      {mode === "operations" ? "Toàn hệ thống (Tất cả cơ sở)" : "Tất cả cơ sở của tôi"}
                    </option>
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Quick range presets */}
              <div>
                <span className="mb-1 block text-[11px] font-bold text-slate-600">Khoảng thời gian</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                  {RANGE_PRESETS.map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      onClick={() => handleSelectPreset(p.days)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                        selectedPresetDays === p.days
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom dates */}
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-600">Từ ngày</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setSelectedPresetDays(null);
                    setFromDate(e.target.value);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-600">Đến ngày</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setSelectedPresetDays(null);
                    setToDate(e.target.value);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800"
                />
              </label>
            </div>

            {/* Result filter (only applies to access_events) */}
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-slate-600">
                Lọc kết quả truy cập (access_events)
              </span>
              <select
                value={resultFilter}
                onChange={(e) => setResultFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {RESULT_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {ctaWarning && (
            <div role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
              <AlertTriangle size={15} className="shrink-0 text-amber-600" />
              <span>{ctaWarning}</span>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
              <AlertTriangle size={15} className="shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {loading && !data ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-blue-600" />
              Đang tổng hợp thống kê giờ cao điểm...
            </div>
          ) : data ? (
            <>
              {/* KPI Summary Strip */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <span className="text-[11px] font-bold uppercase text-slate-500">Tổng lượt ra/vào cửa</span>
                  <strong className="mt-1 block text-2xl font-extrabold text-slate-900">
                    {data.totalEvents ?? 0}
                  </strong>
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px]">
                    <span className="font-semibold text-blue-700">Granted: {data.totalGrantedCount ?? 0}</span>
                    <span className="font-semibold text-amber-700">Denied: {data.totalDeniedCount ?? 0}</span>
                    {showErrorCol && (
                      <span className="font-semibold text-rose-700">Error: {data.totalErrorCount ?? 0}</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                  <span className="text-[11px] font-bold uppercase text-blue-700 flex items-center gap-1">
                    <Clock size={12} /> Cao điểm ra/vào kho
                  </span>
                  {data.peakSlot ? (
                    <>
                      <strong className="mt-1 block text-xl font-extrabold text-blue-950 font-mono">
                        {data.peakSlot.label}
                      </strong>
                      <span className="text-[11px] font-semibold text-blue-700">
                        {data.peakSlot.totalEvents} lượt truy cập
                      </span>
                    </>
                  ) : (
                    <span className="mt-2 block text-xs text-slate-500">Chưa có dữ liệu truy cập</span>
                  )}
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <span className="text-[11px] font-bold uppercase text-emerald-700">
                    Check-in tại quầy (Cần Staff)
                  </span>
                  <strong className="mt-1 block text-2xl font-extrabold text-emerald-950">
                    {data.totalCheckInCount ?? 0}
                  </strong>
                  <span className="text-[11px] text-emerald-800">
                    Cao điểm:{" "}
                    <strong className="font-mono">{data.peakCheckInSlot?.label || "Chưa có"}</strong>
                  </span>
                </div>

                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
                  <span className="text-[11px] font-bold uppercase text-indigo-700">
                    Check-out / Trả kho (Cần Staff)
                  </span>
                  <strong className="mt-1 block text-2xl font-extrabold text-indigo-950">
                    {data.totalCheckOutCount ?? 0}
                  </strong>
                  <span className="text-[11px] text-indigo-800">
                    Cao điểm:{" "}
                    <strong className="font-mono">{data.peakCheckOutSlot?.label || "Chưa có"}</strong>
                  </span>
                </div>
              </div>

              {/* Stacked Bar Chart (Pure CSS/SVG + Tailwind — zero chart lib) */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Biểu đồ phân bổ theo 6 khung 4 giờ
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {chartMode === "access"
                        ? "Số lượt quẹt mã PIN / cửa từ (Granted vs Denied)."
                        : "Số lượt bàn giao nhận kho & nghiệm thu trả kho cần Staff trực tại quầy (không phụ thuộc lọc result)."}
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
                    <button
                      type="button"
                      onClick={() => setChartMode("access")}
                      className={`rounded-md px-3 py-1 text-xs font-bold transition cursor-pointer ${
                        chartMode === "access"
                          ? "bg-white text-blue-700 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Ra/vào kho (Access)
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode("counter")}
                      className={`rounded-md px-3 py-1 text-xs font-bold transition cursor-pointer ${
                        chartMode === "counter"
                          ? "bg-white text-emerald-700 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Tại quầy (Check-in / Out)
                    </button>
                  </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
                  {chartMode === "access" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-blue-600 inline-block" /> Granted
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-amber-500 inline-block" /> Denied
                      </span>
                      {showErrorCol && (
                        <span className="inline-flex items-center gap-1.5">
                          <i className="h-2.5 w-2.5 rounded-xs bg-rose-500 inline-block" /> Error
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-emerald-600 inline-block" /> Check-in (Nhận kho)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-indigo-600 inline-block" /> Check-out (Trả kho)
                      </span>
                    </>
                  )}
                </div>

                {/* 6 Vertical Stacked Columns */}
                <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-48 pt-6 px-2 border-b border-slate-200">
                  {slots.map((slot) => {
                    const isPeakAccess =
                      chartMode === "access" && data.peakSlot?.slotIndex === slot.slotIndex;
                    const isPeakCounter =
                      chartMode === "counter" &&
                      (data.peakCheckInSlot?.slotIndex === slot.slotIndex ||
                        data.peakCheckOutSlot?.slotIndex === slot.slotIndex);
                    const isPeak = isPeakAccess || isPeakCounter;

                    const valA =
                      chartMode === "access"
                        ? Number(slot.grantedCount || 0)
                        : Number(slot.checkInCount || 0);
                    const valB =
                      chartMode === "access"
                        ? Number(slot.deniedCount || 0)
                        : Number(slot.checkOutCount || 0);
                    const valC =
                      chartMode === "access" && showErrorCol ? Number(slot.errorCount || 0) : 0;
                    const totalVal = valA + valB + valC;

                    const pctTotal = totalVal > 0 ? Math.max(6, (totalVal / maxBarValue) * 100) : 0;
                    const pctA = totalVal > 0 ? (valA / totalVal) * 100 : 0;
                    const pctB = totalVal > 0 ? (valB / totalVal) * 100 : 0;
                    const pctC = totalVal > 0 ? (valC / totalVal) * 100 : 0;

                    return (
                      <div key={slot.slotIndex} className="flex flex-col items-center h-full justify-end">
                        <span
                          className={`mb-1 text-[11px] font-bold ${
                            isPeak ? "text-blue-700" : "text-slate-600"
                          }`}
                        >
                          {totalVal}
                        </span>
                        <div className="w-full max-w-[54px] flex-1 flex items-end justify-center">
                          <div
                            style={{ height: `${pctTotal}%` }}
                            title={`${slot.label}: Tổng ${totalVal} | Lượt phân ca: ${slot.shiftAssignmentCount}`}
                            className={`w-full rounded-t-lg overflow-hidden flex flex-col-reverse transition-all duration-300 ${
                              isPeak ? "ring-2 ring-blue-500 ring-offset-1" : ""
                            } ${totalVal === 0 ? "bg-slate-100 !h-1" : ""}`}
                          >
                            {valA > 0 && (
                              <div
                                style={{ height: `${pctA}%` }}
                                className={chartMode === "access" ? "bg-blue-600" : "bg-emerald-600"}
                              />
                            )}
                            {valB > 0 && (
                              <div
                                style={{ height: `${pctB}%` }}
                                className={chartMode === "access" ? "bg-amber-500" : "bg-indigo-600"}
                              />
                            )}
                            {valC > 0 && (
                              <div style={{ height: `${pctC}%` }} className="bg-rose-500" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Slot X-Axis Labels */}
                <div className="grid grid-cols-6 gap-2 sm:gap-4 text-center px-2">
                  {slots.map((slot) => {
                    const isPeak =
                      (chartMode === "access" && data.peakSlot?.slotIndex === slot.slotIndex) ||
                      (chartMode === "counter" &&
                        (data.peakCheckInSlot?.slotIndex === slot.slotIndex ||
                          data.peakCheckOutSlot?.slotIndex === slot.slotIndex));
                    return (
                      <div key={slot.slotIndex} className="space-y-0.5">
                        <div
                          className={`font-mono text-[11px] font-bold ${
                            isPeak ? "text-blue-700" : "text-slate-700"
                          }`}
                        >
                          {slot.label}
                        </div>
                        {isPeak && (
                          <span className="inline-block rounded bg-blue-100 px-1.5 py-0.2 text-[9px] font-extrabold text-blue-700">
                            PEAK
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6-Slot Staffing Coverage Comparison Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 border-b border-slate-200">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Users size={14} className="text-blue-600" />
                    Bảng đối chiếu Tải truy cập / Quầy vs Nhân sự trực thực tế
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Số liệu ca trực tính từ `staff_shifts` (trừ cancelled) &amp; `shift_assignments` (trừ absent)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-500">
                        <th className="px-3 py-2.5">Khung giờ</th>
                        <th className="px-2.5 py-2.5 text-right">Granted</th>
                        <th className="px-2.5 py-2.5 text-right">Denied</th>
                        {showErrorCol && <th className="px-2.5 py-2.5 text-right">Error</th>}
                        <th className="px-2.5 py-2.5 text-right">Tổng ra/vào</th>
                        <th className="px-2.5 py-2.5 text-right">Check-in</th>
                        <th className="px-2.5 py-2.5 text-right">Check-out</th>
                        <th className="px-2.5 py-2.5 text-right" title="Số ca trực giao với khung giờ">
                          Số ca
                        </th>
                        <th className="px-2.5 py-2.5 text-right" title="Số nhân viên khác nhau (distinct employeeId)">
                          NV distinct
                        </th>
                        <th className="px-2.5 py-2.5 text-right" title="Tổng số lượt phân công (shiftId, employeeId)">
                          Lượt phân ca
                        </th>
                        <th className="px-2.5 py-2.5 text-right" title="Số lượt phân công đã check-in ca thực tế">
                          Đã check-in ca
                        </th>
                        <th className="px-3 py-2.5">Cảnh báo độ phủ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {slots.map((slot) => {
                        const counterLoad = Number(slot.checkInCount || 0) + Number(slot.checkOutCount || 0);
                        const hasDemand = Number(slot.totalEvents || 0) > 0 || counterLoad > 0;
                        const noStaff = hasDemand && Number(slot.shiftAssignmentCount || 0) === 0;
                        const highLoad =
                          !noStaff &&
                          Number(slot.shiftAssignmentCount || 0) > 0 &&
                          (Number(slot.totalEvents || 0) + counterLoad) / Number(slot.shiftAssignmentCount) >= 15;
                        const isPeakSlot = data.peakSlot?.slotIndex === slot.slotIndex;

                        return (
                          <tr
                            key={slot.slotIndex}
                            className={
                              noStaff
                                ? "bg-rose-50/50"
                                : isPeakSlot
                                ? "bg-blue-50/40"
                                : "hover:bg-slate-50/70"
                            }
                          >
                            <td className="px-3 py-2 font-mono font-bold text-slate-900 whitespace-nowrap">
                              {slot.label}
                              {isPeakSlot && (
                                <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-extrabold text-blue-700">
                                  PEAK
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right font-semibold text-blue-700">{slot.grantedCount}</td>
                            <td className="px-2.5 py-2 text-right font-semibold text-amber-700">{slot.deniedCount}</td>
                            {showErrorCol && (
                              <td className="px-2.5 py-2 text-right font-semibold text-rose-700">{slot.errorCount}</td>
                            )}
                            <td className="px-2.5 py-2 text-right font-extrabold text-slate-900">{slot.totalEvents}</td>
                            <td className="px-2.5 py-2 text-right font-bold text-emerald-700">{slot.checkInCount}</td>
                            <td className="px-2.5 py-2 text-right font-bold text-indigo-700">{slot.checkOutCount}</td>
                            <td className="px-2.5 py-2 text-right text-slate-700">{slot.shiftCount}</td>
                            <td className="px-2.5 py-2 text-right text-slate-700">{slot.assignedStaffCount}</td>
                            <td className="px-2.5 py-2 text-right font-bold text-slate-900">
                              {slot.shiftAssignmentCount}
                            </td>
                            <td className="px-2.5 py-2 text-right text-emerald-700 font-semibold">
                              {slot.attendedAssignmentCount}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {noStaff ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                                  <AlertTriangle size={11} /> Chưa có nhân sự trực
                                </span>
                              ) : highLoad ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Tải cao / ca
                                </span>
                              ) : hasDemand ? (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Đủ độ phủ
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Thấp / Không phát sinh</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
