import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import catalogApi from "../services/api/catalogApi";
import customerSupportService from "../api/customerSupportService";
import { useLanguage } from "../context/LanguageContext";

function extractWallClockTime(isoString) {
  if (!isoString) return "";
  const match = /T(\d{2}:\d{2})/.exec(String(isoString));
  if (match) return match[1];
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatShiftWindow(startsAt, endsAt) {
  if (!startsAt || !endsAt) return "";
  const s = extractWallClockTime(startsAt);
  const e = extractWallClockTime(endsAt);
  return s && e ? `${s} – ${e}` : "";
}

function formatShiftName(name, isVi) {
  if (!name) return isVi ? "Ca trực" : "Shift";
  const lower = String(name).trim().toLowerCase();
  if (isVi) {
    if (lower === "morning shift" || lower === "morning") return "Ca sáng";
    if (lower === "afternoon shift" || lower === "afternoon") return "Ca chiều";
    if (lower === "night shift" || lower === "night" || lower === "evening shift") return "Ca tối / đêm";
    if (lower.includes("full-day") || lower.includes("full day")) return "Ca cả ngày";
  } else {
    if (lower === "ca sáng") return "Morning Shift";
    if (lower === "ca chiều") return "Afternoon Shift";
    if (lower === "ca tối" || lower === "ca đêm" || lower === "ca tối / đêm") return "Night Shift";
  }
  return name;
}

function mapUrgentError(err) {
  const code = String(err?.code || err?.errorCode || "").toLowerCase();
  if (code.includes("staffcurrentlyonshift")) {
    return "Hiện đang có nhân viên trực tại quầy của cơ sở. Vui lòng tới trực tiếp quầy để làm thủ tục nhận kho.";
  }
  if (code.includes("alreadycheckedin")) {
    return "Đặt chỗ / hợp đồng này đã hoàn tất check-in.";
  }
  if (code.includes("checkinnoteligible")) {
    return "Đặt chỗ / hợp đồng chưa thanh toán xác nhận hoặc đã hủy/kết thúc, không thể yêu cầu hỗ trợ check-in.";
  }
  if (code.includes("urgentcheckinalreadyopen")) {
    return "Bạn đã có yêu cầu hỗ trợ check-in khẩn đang chờ xử lý cho đơn này. Vui lòng chờ nhân viên/quản lý phản hồi.";
  }
  if (err?.status === 429 || code.includes("cooldown") || code.includes("dailylimit")) {
    return err?.message || "Bạn đã gửi yêu cầu khẩn gần đây. Vui lòng thử lại sau.";
  }
  return err?.message || "Không thể gửi yêu cầu hỗ trợ check-in khẩn.";
}

export default function ShiftCoverageNotice({
  coverage: initialCoverage = null,
  facilityId,
  date,
  mode = "checkin", // "quote" | "checkin"
  eligibleForUrgentCheckIn = false,
  agreementId = null,
  reservationId = null,
}) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const [coverage, setCoverage] = useState(initialCoverage);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);

  useEffect(() => {
    setCoverage(initialCoverage);
  }, [initialCoverage]);

  useEffect(() => {
    if (initialCoverage || !facilityId) return;
    let active = true;
    setLoading(true);
    catalogApi
      .getFacilityShiftCoverage(facilityId, date)
      .then((res) => {
        if (active && res) setCoverage(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCoverage, facilityId, date]);

  if (loading && !coverage) return null;
  if (!coverage) return null;

  const hasAssignedShift = Boolean(coverage.hasAssignedShiftOnDate);
  const hasActiveStaff = Boolean(coverage.hasActiveStaffOnShiftNow);
  const shifts = Array.isArray(coverage.shiftsOnDate) ? coverage.shiftsOnDate : [];

  const handleUrgentSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const payload = {
        agreementId: agreementId ? Number(agreementId) : null,
        reservationId: reservationId ? Number(reservationId) : null,
        contactPhone: contactPhone.trim() || null,
        note: note.trim() || null,
      };
      const res = await customerSupportService.requestUrgentCheckInAssistance(payload);
      setCreatedResult(res);
      setModalOpen(false);
    } catch (err) {
      setSubmitError(mapUrgentError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === "quote") {
    return (
      <div className="space-y-2 text-xs">
        {!hasAssignedShift ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">warning</span>
              <div>
                <p className="font-bold">Cơ sở chưa có ca trực phân công vào ngày nhận kho dự kiến</p>
                <p className="mt-0.5 text-[11px] leading-relaxed">
                  {coverage.warningMessage ||
                    "Bạn vẫn có thể đặt thuê kho, tuy nhiên cơ sở hiện chưa xếp nhân sự trực vào ngày đã chọn."}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[16px] text-blue-600">schedule</span>
              <span>Khung giờ ca trực dự kiến ({coverage.assignedShiftCountOnDate || shifts.length} ca):</span>
            </div>
            {shifts.length > 0 && (
              <ul className="mt-1.5 space-y-1 text-[11px] tabular-nums">
                {shifts.map((s) => (
                  <li key={s.shiftId} className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{formatShiftName(s.shiftName, isVi)}</span>
                    <span>
                      {formatShiftWindow(s.startsAt, s.endsAt)} · {s.assignedStaffCount} {isVi ? "nhân viên" : "staff"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs space-y-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            hasAssignedShift
              ? "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          }`}
        >
          <span className="material-symbols-outlined text-[13px]">event_available</span>
          {hasAssignedShift
            ? `Lịch trực ngày nhận kho: Đã phân công ${coverage.assignedShiftCountOnDate || shifts.length} ca`
            : "Lịch trực ngày nhận kho: Chưa có ca phân công"}
        </span>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            hasActiveStaff
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          }`}
        >
          <span className="material-symbols-outlined text-[13px]">
            {hasActiveStaff ? "verified_user" : "person_off"}
          </span>
          {hasActiveStaff
            ? `Tại quầy: Đang có ${coverage.activeStaffOnShiftNowCount || 1} nhân viên trực`
            : "Tại quầy: Chưa có nhân viên điểm danh trực lúc này"}
        </span>
      </div>

      {shifts.length > 0 && (
        <div className="text-[11px] text-slate-600 dark:text-zinc-400 tabular-nums">
          <span className="font-semibold">{isVi ? "Ca trực trong ngày: " : "Shifts on date: "}</span>
          {shifts
            .map((s) => `${formatShiftName(s.shiftName, isVi)} (${formatShiftWindow(s.startsAt, s.endsAt)})`)
            .join(" • ")}
        </div>
      )}

      <p className="text-[11px] text-slate-600 dark:text-zinc-400">
        Mã PIN mở cửa chỉ được cấp sau khi nhân viên cơ sở hoàn tất đối chiếu CCCD và bàn giao trực tiếp tại quầy.
      </p>

      {createdResult?.ticket && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 space-y-1">
          <p className="font-bold">
            Đã gửi yêu cầu hỗ trợ check-in khẩn #{createdResult.ticket.ticketNo}
          </p>
          <p className="text-[11px]">
            Quản lý và nhân viên cơ sở đã nhận thông báo điều phối.{" "}
            {createdResult.nextAllowedAt
              ? `Có thể gửi lại sau ${new Date(createdResult.nextAllowedAt).toLocaleTimeString("vi-VN")}.`
              : ""}
          </p>
          <Link to="/support" className="inline-block text-[11px] font-bold text-emerald-700 underline">
            Xem chi tiết ticket hỗ trợ →
          </Link>
        </div>
      )}

      {eligibleForUrgentCheckIn && !hasActiveStaff && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              setSubmitError("");
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">campaign</span>
            Yêu cầu hỗ trợ check-in khẩn
          </button>
        </div>
      )}

      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && !submitting && setModalOpen(false)}
          >
            <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-6 text-[#0B1C30] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.10)] dark:border-zinc-800 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.60)] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Yêu cầu hỗ trợ check-in khẩn</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Gửi cảnh báo khẩn tới Quản lý &amp; Nhân viên cơ sở để hỗ trợ bàn giao kho trực tiếp tại quầy.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !submitting && setModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              {submitError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleUrgentSubmit} className="space-y-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-slate-700">Số điện thoại liên hệ (tùy chọn)</span>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="VD: 0909123456"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-rose-500"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">Ghi chú tình trạng hiện tại (tùy chọn)</span>
                  <textarea
                    rows="3"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Tôi đang đứng trước cổng kho cần nhận phòng..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-rose-500"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? "Đang gửi..." : "Gửi yêu cầu khẩn"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
