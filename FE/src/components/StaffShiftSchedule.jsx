import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  X,
  XCircle,
} from "lucide-react";
import { CardSkeleton } from "./SkeletonLoader";
import EmptyState from "./EmptyState";
import staffShiftService from "../api/staffShiftService";

const DEFAULT_CUTOFF_HOURS = 12;

const SWAP_STATUS_META = {
  pending_peer: {
    labelVi: "Chờ đồng nghiệp",
    labelEn: "Pending Peer",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  peer_accepted: {
    labelVi: "Chờ Manager duyệt",
    labelEn: "Pending Manager",
    cls: "bg-blue-50 text-blue-800 border-blue-200",
  },
  peer_rejected: {
    labelVi: "Đồng nghiệp từ chối",
    labelEn: "Peer Rejected",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
  manager_approved: {
    labelVi: "Đã đổi ca",
    labelEn: "Approved & Swapped",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  manager_rejected: {
    labelVi: "Manager từ chối",
    labelEn: "Manager Rejected",
    cls: "bg-rose-50 text-rose-800 border-rose-200",
  },
  cancelled: {
    labelVi: "Đã hủy",
    labelEn: "Cancelled",
    cls: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

function formatTime(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDateTimeLocal(isoString, isVi = true) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString(isVi ? "vi-VN" : "en-US", { dateStyle: "short", timeStyle: "short" });
}

function getShiftDateBlock(isoString, isVi = true) {
  if (!isoString) return { weekday: "—", dayMonth: "—" };
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { weekday: "—", dayMonth: "—" };
  const weekdaysVi = ["CHỦ NHẬT", "THỨ 2", "THỨ 3", "THỨ 4", "THỨ 5", "THỨ 6", "THỨ 7"];
  const weekdaysEn = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const weekday = (isVi ? weekdaysVi : weekdaysEn)[d.getUTCDay()];
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return { weekday, dayMonth: `${day}/${month}` };
}

function isToday(isoString) {
  if (!isoString) return false;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getUTCDate() === now.getUTCDate() &&
    d.getUTCMonth() === now.getUTCMonth() &&
    d.getUTCFullYear() === now.getUTCFullYear()
  );
}

function formatShiftName(name, isVi = true) {
  if (!name) return isVi ? "Ca trực" : "Standard Shift";
  const lower = name.toLowerCase();
  if (lower.includes("morning") || lower.includes("sáng")) return isVi ? "Ca sáng" : "Morning Shift";
  if (lower.includes("afternoon") || lower.includes("chiều")) return isVi ? "Ca chiều" : "Afternoon Shift";
  if (lower.includes("night") || lower.includes("tối")) return isVi ? "Ca tối" : "Night Shift";
  return name;
}

export default function StaffShiftSchedule({ facilityId, timetable = false }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const isVi = lang === "vi";
  const currentUserId = Number(user?.userId || user?.id || 0);

  const [shifts, setShifts] = useState([]);
  const [swaps, setSwaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [swapsLoading, setSwapsLoading] = useState(false);
  const [error, setError] = useState("");
  const [swapNotice, setSwapNotice] = useState("");
  const [swapError, setSwapError] = useState("");

  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });

  // Shift Swap tabs & action states
  const [swapTab, setSwapTab] = useState("received"); // "received" | "sent"
  const [peerNotes, setPeerNotes] = useState({});
  const [actingSwapId, setActingSwapId] = useState(null);

  // Create Shift Swap modal
  const [swapModalShift, setSwapModalShift] = useState(null);
  const [targetEmployeeId, setTargetEmployeeId] = useState("");
  const [targetShiftId, setTargetShiftId] = useState("");
  const [swapReason, setSwapReason] = useState("");
  const [creatingSwap, setCreatingSwap] = useState(false);
  const [modalError, setModalError] = useState("");

  const loadShifts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await staffShiftService.getMyShifts({ facilityId });
      setShifts(data || []);
    } catch (err) {
      setError(err?.message || (isVi ? "Không thể tải lịch ca trực." : "Unable to load shift schedule."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, isVi]);

  const loadSwaps = useCallback(async () => {
    setSwapsLoading(true);
    try {
      const data = await staffShiftService.getShiftSwaps({ facilityId });
      setSwaps(data || []);
    } catch {
      setSwaps([]);
    } finally {
      setSwapsLoading(false);
    }
  }, [facilityId]);

  useEffect(() => {
    loadShifts();
    if (!timetable) {
      loadSwaps();
    }
  }, [loadShifts, loadSwaps, timetable]);

  const receivedSwaps = useMemo(
    () => swaps.filter((s) => Number(s.targetEmployeeId) === currentUserId),
    [swaps, currentUserId]
  );
  const sentSwaps = useMemo(
    () => swaps.filter((s) => Number(s.requesterEmployeeId) === currentUserId),
    [swaps, currentUserId]
  );
  const pendingReceivedCount = useMemo(
    () => receivedSwaps.filter((s) => String(s.status || "").toLowerCase() === "pending_peer").length,
    [receivedSwaps]
  );

  // Open 1-1 swap modal for a specific scheduled shift
  function openSwapModal(shift) {
    setSwapModalShift(shift);
    setTargetEmployeeId("");
    setTargetShiftId("");
    setSwapReason("");
    setModalError("");
  }

  async function handleCreateSwap(e) {
    e.preventDefault();
    if (!swapModalShift) return;
    setModalError("");

    const tEmpId = Number(targetEmployeeId);
    const tShiftId = Number(targetShiftId);
    if (!Number.isSafeInteger(tEmpId) || tEmpId <= 0) {
      setModalError(isVi ? "Vui lòng nhập ID đồng nghiệp hợp lệ." : "Please enter a valid colleague ID.");
      return;
    }
    if (!Number.isSafeInteger(tShiftId) || tShiftId <= 0) {
      setModalError(
        isVi
          ? "Vui lòng nhập ID ca trực (scheduled) của đồng nghiệp (chỉ hỗ trợ đổi ngang 1-1)."
          : "Please enter a valid colleague shift ID (1-1 swap required)."
      );
      return;
    }
    if (!swapReason.trim()) {
      setModalError(isVi ? "Vui lòng nhập lý do xin đổi ca." : "Please provide a reason.");
      return;
    }

    setCreatingSwap(true);
    try {
      await staffShiftService.createShiftSwap({
        requesterShiftId: Number(swapModalShift.shiftId),
        targetShiftId: tShiftId,
        targetEmployeeId: tEmpId,
        reason: swapReason.trim(),
      });
      setSwapModalShift(null);
      setSwapTab("sent");
      setSwapNotice(
        isVi
          ? "Đã gửi yêu cầu đổi ca ngang 1-1 — đang chờ đồng nghiệp xác nhận."
          : "1-1 shift swap request sent — awaiting colleague confirmation."
      );
      setTimeout(() => setSwapNotice(""), 4500);
      await loadSwaps();
    } catch (err) {
      // Hiển thị trực tiếp error.message từ BE (tự khớp cutoff giờ động cấu hình trên BE)
      setModalError(err?.message || (isVi ? "Không thể tạo yêu cầu đổi ca." : "Failed to create swap request."));
    } finally {
      setCreatingSwap(false);
    }
  }

  async function handleRespondSwap(swapId, accept) {
    setActingSwapId(swapId);
    setSwapError("");
    setSwapNotice("");
    try {
      await staffShiftService.respondShiftSwap(swapId, {
        accept,
        note: (peerNotes[swapId] || "").trim() || undefined,
      });
      setSwapNotice(
        accept
          ? isVi
            ? "Đã chấp thuận lời mời đổi ca — yêu cầu đã chuyển lên Manager duyệt."
            : "Swap accepted — forwarded to Facility Manager for final approval."
          : isVi
          ? "Đã từ chối lời mời đổi ca."
          : "Swap request declined."
      );
      setTimeout(() => setSwapNotice(""), 4500);
      await Promise.all([loadSwaps(), loadShifts()]);
    } catch (err) {
      setSwapError(err?.message || (isVi ? "Không thể phản hồi yêu cầu đổi ca." : "Failed to respond."));
    } finally {
      setActingSwapId(null);
    }
  }

  async function handleCancelSwap(swapId) {
    setActingSwapId(swapId);
    setSwapError("");
    setSwapNotice("");
    try {
      await staffShiftService.cancelShiftSwap(swapId);
      setSwapNotice(isVi ? "Đã hủy yêu cầu đổi ca." : "Shift swap request cancelled.");
      setTimeout(() => setSwapNotice(""), 4000);
      await loadSwaps();
    } catch (err) {
      setSwapError(err?.message || (isVi ? "Không thể hủy yêu cầu đổi ca." : "Failed to cancel request."));
    } finally {
      setActingSwapId(null);
    }
  }

  const now = new Date();
  const visibleSwaps = swapTab === "received" ? receivedSwaps : sentSwaps;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-zinc-900">
              calendar_clock
            </span>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              {t("staff_shifts.title", "Lịch trực ca làm việc")}
            </h2>
            {currentUserId > 0 && !timetable && (
              <span className="whitespace-nowrap rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 border border-blue-100">
                {isVi ? "Mã NV" : "My ID"}: #{currentUserId}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {shifts.length} {isVi ? "ca trực" : "shifts"}
            </span>
            <button
              type="button"
              onClick={() => {
                loadShifts();
                if (!timetable) loadSwaps();
              }}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 active:scale-95 transition disabled:opacity-50 cursor-pointer"
            >
              <span className={`material-symbols-outlined text-[15px] ${loading ? "animate-spin" : ""}`}>
                refresh
              </span>
              {loading ? t("common.loading", "Đang tải...") : t("common.refresh", "Làm mới")}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-xs font-medium text-rose-800">
            <span className="material-symbols-outlined text-[16px] text-rose-600">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* List / Timetable */}
        {loading ? (
          <CardSkeleton count={3} />
        ) : shifts.length === 0 ? (
          <EmptyState
            icon="event_busy"
            title={t("staff_shifts.no_shifts", "Chưa có ca trực nào")}
            description={t("staff_shifts.no_shifts_desc", "Quản lý cơ sở chưa phân công ca làm việc.")}
          />
        ) : timetable ? (() => {
          const year = viewDate.getFullYear();
          const month = viewDate.getMonth();
          const firstDay = new Date(year, month, 1);
          const startOffset = (firstDay.getDay() + 6) % 7;
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const prevMonthDays = new Date(year, month, 0).getDate();

          const shiftsByDay = {};
          shifts.forEach((s) => {
            const d = new Date(s.startsAt);
            if (Number.isNaN(d.getTime())) return;
            const k = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
            if (!shiftsByDay[k]) shiftsByDay[k] = [];
            shiftsByDay[k].push(s);
          });

          const cells = [];
          for (let i = 0; i < 42; i++) {
            const dayNum = i - startOffset + 1;
            let cellDate;
            let inMonth = true;
            if (dayNum <= 0) {
              cellDate = new Date(year, month - 1, prevMonthDays + dayNum);
              inMonth = false;
            } else if (dayNum > daysInMonth) {
              cellDate = new Date(year, month + 1, dayNum - daysInMonth);
              inMonth = false;
            } else {
              cellDate = new Date(year, month, dayNum);
            }
            const key = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, "0")}-${String(cellDate.getDate()).padStart(2, "0")}`;
            cells.push({ day: cellDate.getDate(), key, inMonth, dayShifts: shiftsByDay[key] || [] });
          }

          const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          const selectedShifts = shiftsByDay[selectedDayKey] || [];
          const monthLabel = isVi
            ? `Tháng ${month + 1}, ${year}`
            : viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
          const dayHeaders = isVi ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

          return (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-slate-900">{monthLabel}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setViewDate(new Date(year, month - 1, 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title={isVi ? "Tháng trước" : "Previous month"}
                  >
                    <span className="material-symbols-outlined text-[16px]">keyboard_arrow_up</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewDate(new Date(year, month + 1, 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title={isVi ? "Tháng sau" : "Next month"}
                  >
                    <span className="material-symbols-outlined text-[16px]">keyboard_arrow_down</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500">
                {dayHeaders.map((h) => (
                  <div key={h} className="py-1">{h}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {cells.map((c) => {
                  const isTodayCell = c.key === todayKey;
                  const isSelected = c.key === selectedDayKey;
                  const hasShift = c.dayShifts.length > 0;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSelectedDayKey(c.key)}
                      className={`relative flex h-9 flex-col items-center justify-center rounded-full transition cursor-pointer ${
                        isTodayCell
                          ? "bg-zinc-900 dark:bg-zinc-100 font-bold text-white dark:text-zinc-950 shadow-xs"
                          : isSelected
                          ? "bg-blue-100 dark:bg-blue-950/70 font-bold text-blue-900 dark:text-blue-200 ring-1 ring-blue-400 dark:ring-blue-500"
                          : c.inMonth
                          ? "text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
                          : "text-slate-300 dark:text-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-800/50"
                      }`}
                    >
                      <span>{c.day}</span>
                      {hasShift && (
                        <span
                          className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                            isTodayCell ? "bg-emerald-400" : "bg-blue-600"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                <div className="font-bold text-slate-700 mb-1.5">
                  {isVi ? `Ca trực ngày ${selectedDayKey.split("-").reverse().join("/")}` : `Shifts on ${selectedDayKey}`}
                </div>
                {selectedShifts.length === 0 ? (
                  <p className="text-[11px] text-slate-400">{isVi ? "Không có ca trực trong ngày này." : "No shifts scheduled."}</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedShifts.map((s) => (
                      <div key={`${s.shiftId}-${s.startsAt}`} className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 border border-slate-200/70">
                        <span className="font-semibold text-slate-900">
                          {formatShiftName(s.shiftName, isVi)}{" "}
                          <span className="font-mono text-[10px] text-slate-400">#{s.shiftId}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-600">{formatTime(s.startsAt)} - {formatTime(s.endsAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })() : (
          <div className="space-y-3">
            {shifts.map((shift) => {
              const today = isToday(shift.startsAt);
              const shiftStartDate = new Date(shift.startsAt);
              const shiftEndDate = new Date(shift.endsAt);

              let statusType = "upcoming";
              if (now > shiftEndDate) {
                statusType = "past";
              } else if (now >= shiftStartDate && now <= shiftEndDate) {
                statusType = "current";
              }

              const isCurrent = statusType === "current";
              const isPast = statusType === "past";
              const dateInfo = getShiftDateBlock(shift.startsAt, isVi);

              const assignmentStatus = String(shift.assignmentStatus || shift.status || "scheduled").toLowerCase();
              const hoursUntilStart = (shiftStartDate.getTime() - now.getTime()) / 3600000;
              const isScheduledStatus = assignmentStatus === "scheduled";
              const meetsCutoff = hoursUntilStart >= DEFAULT_CUTOFF_HOURS;
              const canRequestSwap = !isPast && !isCurrent && isScheduledStatus && meetsCutoff;

              const swapTooltip = !isScheduledStatus
                ? isVi
                  ? `Chỉ đổi được ca ở trạng thái scheduled (hiện tại: ${assignmentStatus}).`
                  : `Only scheduled shifts can be swapped (current: ${assignmentStatus}).`
                : !meetsCutoff
                ? isVi
                  ? `Cần gửi yêu cầu trước giờ vào ca tối thiểu ${DEFAULT_CUTOFF_HOURS} giờ.`
                  : `Swap requests must be submitted at least ${DEFAULT_CUTOFF_HOURS}h before shift start.`
                : isVi
                ? "Gửi yêu cầu đổi ca ngang 1-1 với đồng nghiệp cùng cơ sở"
                : "Request a 1-1 shift swap with a colleague";

              return (
                <div
                  key={`${shift.shiftId}-${shift.startsAt}`}
                  className={`relative overflow-hidden rounded-xl border p-4 transition-all duration-200 ${
                    isCurrent
                      ? "border-blue-500 bg-gradient-to-r from-blue-50/80 to-indigo-50/40 dark:from-blue-950/60 dark:to-indigo-950/40 shadow-sm ring-2 ring-blue-500/20"
                      : today
                      ? "border-blue-200/90 dark:border-blue-800 bg-blue-50/20 dark:bg-blue-950/30"
                      : "border-slate-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-xs"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Left: Date & Info */}
                    <div className="flex items-start gap-3">
                      <div
                        className={`min-w-[68px] rounded-xl px-2 py-2 text-center shrink-0 border ${
                          isCurrent
                            ? "border-blue-500 bg-blue-600 text-white shadow-xs font-bold"
                            : today
                            ? "border-blue-300 bg-blue-50 text-blue-900 font-bold"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span
                          className={`block text-[10px] uppercase tracking-wider font-extrabold ${
                            isCurrent ? "text-blue-100" : today ? "text-blue-700" : "text-slate-500"
                          }`}
                        >
                          {today ? (isVi ? "HÔM NAY" : "TODAY") : dateInfo.weekday}
                        </span>
                        <span
                          className={`block text-sm font-black leading-tight mt-0.5 ${
                            isCurrent ? "text-white" : today ? "text-blue-950" : "text-slate-800"
                          }`}
                        >
                          {dateInfo.dayMonth}
                        </span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {formatShiftName(shift.shiftName, isVi)}
                          </span>
                          <span className="font-mono text-[10px] rounded bg-slate-100 px-1.5 py-0.5 text-slate-500 whitespace-nowrap">
                            {isVi ? "Ca" : "Shift"} #{shift.shiftId}
                          </span>

                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500 bg-blue-100/90 px-2.5 py-0.5 text-[10px] font-bold text-blue-800 animate-pulse">
                              <span className="h-2 w-2 rounded-full bg-blue-600" />
                              {t("staff_shifts.current_shift", "Ca hiện tại")}
                            </span>
                          ) : isPast ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                              {t("staff_shifts.past_shift", "Đã qua")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              {t("staff_shifts.upcoming_shift", "Sắp tới")}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px] text-slate-400">
                              schedule
                            </span>
                            <strong className="text-slate-700">
                              {formatTime(shift.startsAt)} – {formatTime(shift.endsAt)}
                            </strong>
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <span className="material-symbols-outlined text-[14px] text-slate-400">
                              storefront
                            </span>
                            {shift.facilityName || (isVi ? "Cơ sở trực" : "Facility")}
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <span className="material-symbols-outlined text-[14px] text-slate-400">
                              badge
                            </span>
                            {shift.dutyRole || (isVi ? "Nhân viên vận hành" : "Operations Staff")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Group 5 1-1 Shift Swap Action */}
                    {!isPast && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={!canRequestSwap}
                          title={swapTooltip}
                          onClick={() => openSwapModal(shift)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            canRequestSwap
                              ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                              : "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <ArrowLeftRight size={13} />
                          <span>{isVi ? "Đổi ca ngang" : "Swap 1-1"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Group 5: Shift Swaps Panel (Received / Sent) — only in full schedule mode */}
      {!timetable && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ArrowLeftRight size={18} className="text-blue-600" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                {isVi ? "Yêu cầu đổi ca ngang 1-1" : "1-1 Shift Swap Requests"}
              </h3>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-100/70 dark:bg-zinc-800/90 p-0.5">
              <button
                type="button"
                onClick={() => setSwapTab("received")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  swapTab === "received"
                    ? "bg-white dark:bg-zinc-900 text-blue-700 dark:text-blue-400 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{isVi ? "Nhận được" : "Received"}</span>
                {pendingReceivedCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                    {pendingReceivedCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSwapTab("sent")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  swapTab === "sent"
                    ? "bg-white dark:bg-zinc-900 text-blue-700 dark:text-blue-400 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{isVi ? "Đã gửi đi" : "Sent"}</span>
                <span className="rounded-full bg-slate-200 dark:bg-zinc-700 px-1.5 py-0.2 text-[10px] font-bold text-slate-700 dark:text-zinc-200">
                  {sentSwaps.length}
                </span>
              </button>
            </div>
          </div>

          {swapNotice && (
            <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
              <span>{swapNotice}</span>
            </div>
          )}
          {swapError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
              <AlertTriangle size={15} className="text-rose-600 shrink-0" />
              <span>{swapError}</span>
            </div>
          )}

          {swapsLoading ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {isVi ? "Đang tải yêu cầu đổi ca..." : "Loading shift swap requests..."}
            </p>
          ) : visibleSwaps.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {swapTab === "received"
                ? isVi
                  ? "Chưa có lời mời đổi ca nào gửi đến bạn."
                  : "No incoming shift swap requests."
                : isVi
                ? "Bạn chưa gửi yêu cầu đổi ca nào."
                : "You haven't sent any shift swap requests."}
            </p>
          ) : (
            <div className="space-y-3">
              {visibleSwaps.map((sw) => {
                const stKey = String(sw.status || "").toLowerCase();
                const meta = SWAP_STATUS_META[stKey] || {
                  labelVi: sw.status,
                  labelEn: sw.status,
                  cls: "bg-slate-100 text-slate-700 border-slate-200",
                };
                const canPeerRespond = swapTab === "received" && stKey === "pending_peer";
                const canRequesterCancel =
                  swapTab === "sent" && (stKey === "pending_peer" || stKey === "peer_accepted");

                return (
                  <div
                    key={sw.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        {isVi ? "Đổi ca" : "Swap"} #{sw.id} • {sw.facilityName || (isVi ? `Cơ sở #${sw.facilityId}` : `Facility #${sw.facilityId}`)}
                      </span>
                      <span className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.cls}`}>
                        {isVi ? meta.labelVi : meta.labelEn}
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] items-center">
                      <div className="rounded-lg bg-white border border-slate-200 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {sw.requesterEmployeeName} ({sw.requesterEmployeeCode || `#${sw.requesterEmployeeId}`})
                        </div>
                        <div className="font-bold text-blue-800 mt-0.5">
                          {sw.requesterShiftName || `${isVi ? "Ca" : "Shift"} #${sw.requesterShiftId}`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateTimeLocal(sw.requesterShiftStartsAt, isVi)}
                        </div>
                      </div>

                      <ArrowLeftRight size={15} className="mx-auto text-blue-600" />

                      <div className="rounded-lg bg-white border border-slate-200 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {sw.targetEmployeeName} ({sw.targetEmployeeCode || `#${sw.targetEmployeeId}`})
                        </div>
                        <div className="font-bold text-emerald-800 mt-0.5">
                          {sw.targetShiftName || `${isVi ? "Ca" : "Shift"} #${sw.targetShiftId}`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateTimeLocal(sw.targetShiftStartsAt, isVi)}
                        </div>
                      </div>
                    </div>

                    <div className="text-slate-600">
                      <strong className="text-slate-800">{isVi ? "Lý do:" : "Reason:"}</strong> {sw.reason || "—"}
                    </div>

                    {sw.peerResponseNote && (
                      <div className="text-slate-600">
                        <strong className="text-slate-800">{isVi ? "Ghi chú đồng nghiệp:" : "Peer note:"}</strong>{" "}
                        {sw.peerResponseNote}
                      </div>
                    )}
                    {sw.managerDecisionNote && (
                      <div className="text-slate-600">
                        <strong className="text-slate-800">{isVi ? "Ghi chú Manager:" : "Manager note:"}</strong>{" "}
                        {sw.managerDecisionNote}
                      </div>
                    )}

                    {canPeerRespond && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                        <input
                          type="text"
                          value={peerNotes[sw.id] || ""}
                          onChange={(e) =>
                            setPeerNotes((prev) => ({ ...prev, [sw.id]: e.target.value }))
                          }
                          placeholder={isVi ? "Ghi chú phản hồi (tùy chọn)..." : "Response note (optional)..."}
                          className="flex-1 min-w-[180px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={actingSwapId === sw.id}
                          onClick={() => handleRespondSwap(sw.id, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} />
                          <span>{isVi ? "Chấp thuận" : "Accept"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={actingSwapId === sw.id}
                          onClick={() => handleRespondSwap(sw.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 transition cursor-pointer disabled:opacity-50"
                        >
                          <XCircle size={13} />
                          <span>{isVi ? "Từ chối" : "Decline"}</span>
                        </button>
                      </div>
                    )}

                    {canRequesterCancel && (
                      <div className="flex justify-end pt-2 border-t border-slate-200/70">
                        <button
                          type="button"
                          disabled={actingSwapId === sw.id}
                          onClick={() => handleCancelSwap(sw.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50"
                        >
                          <X size={13} />
                          <span>{isVi ? "Hủy yêu cầu" : "Cancel Request"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal: Create 1-1 Shift Swap Request */}
      {swapModalShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isVi ? "Gửi yêu cầu đổi ca ngang 1-1" : "Request 1-1 Shift Swap"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isVi
                    ? "Bắt buộc đổi ngang giữa ca của bạn và 1 ca scheduled của đồng nghiệp cùng cơ sở."
                    : "1-1 swap between your scheduled shift and a colleague's scheduled shift in the same facility."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapModalShift(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* My Selected Shift */}
            <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-xs">
              <div className="text-[10px] font-bold uppercase text-blue-700">
                {isVi ? "Ca trực của bạn muốn đổi" : "Your Shift"}
              </div>
              <div className="mt-0.5 font-bold text-slate-900">
                {formatShiftName(swapModalShift.shiftName, isVi)}{" "}
                <span className="font-mono text-[11px] text-blue-700">(#{swapModalShift.shiftId})</span>
              </div>
              <div className="text-slate-600 mt-0.5">
                {formatDateTimeLocal(swapModalShift.startsAt, isVi)} ({formatTime(swapModalShift.startsAt)} –{" "}
                {formatTime(swapModalShift.endsAt)})
              </div>
            </div>

            {modalError && (
              <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800">
                <AlertTriangle size={15} className="text-rose-600 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSwap} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    {isVi ? "ID đồng nghiệp cùng cơ sở *" : "Colleague Employee ID *"}
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={targetEmployeeId}
                    onChange={(e) => setTargetEmployeeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    placeholder={isVi ? "VD: 21" : "e.g., 21"}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    {isVi ? "ID ca scheduled của đồng nghiệp *" : "Colleague Shift ID *"}
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={targetShiftId}
                    onChange={(e) => setTargetShiftId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    placeholder={isVi ? "VD: 101" : "e.g., 101"}
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  {isVi ? "Lý do đổi ca *" : "Reason *"}
                </span>
                <textarea
                  rows={3}
                  required
                  value={swapReason}
                  onChange={(e) => setSwapReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  placeholder={isVi ? "VD: Có việc gia đình buổi sáng, đã trao đổi với đồng nghiệp..." : "Reason for swapping shifts..."}
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSwapModalShift(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {isVi ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={creatingSwap}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeftRight size={14} />
                  <span>{creatingSwap ? (isVi ? "Đang gửi..." : "Submitting...") : isVi ? "Gửi yêu cầu đổi ca" : "Send Swap Request"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
