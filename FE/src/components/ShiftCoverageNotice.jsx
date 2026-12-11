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

function mapUrgentError(err, isVi = true) {
  const code = String(err?.code || err?.errorCode || "").toLowerCase();
  if (code.includes("staffcurrentlyonshift")) {
    return isVi
      ? "Hiện đang có nhân viên trực tại quầy của cơ sở. Vui lòng tới trực tiếp quầy để làm thủ tục nhận kho."
      : "Staff are currently on duty at the facility counter. Please proceed directly to the counter for check-in.";
  }
  if (code.includes("alreadycheckedin")) {
    return isVi
      ? "Đặt chỗ / hợp đồng này đã hoàn tất check-in."
      : "This reservation or agreement has already checked in.";
  }
  if (code.includes("checkinnoteligible")) {
    return isVi
      ? "Đặt chỗ / hợp đồng chưa thanh toán xác nhận hoặc đã hủy/kết thúc, không thể yêu cầu hỗ trợ check-in."
      : "This reservation or agreement is not eligible for urgent check-in assistance.";
  }
  if (code.includes("urgentcheckinalreadyopen")) {
    return isVi
      ? "Bạn đã có yêu cầu hỗ trợ check-in khẩn đang chờ xử lý cho đơn này. Vui lòng chờ nhân viên/quản lý phản hồi."
      : "An urgent check-in request is already open for this booking. Please wait for staff or manager response.";
  }
  if (err?.status === 429 || code.includes("cooldown") || code.includes("dailylimit")) {
    return (
      err?.message ||
      (isVi
        ? "Bạn đã gửi yêu cầu khẩn gần đây. Vui lòng thử lại sau."
        : "You recently sent an urgent request. Please try again later.")
    );
  }
  return (
    err?.message ||
    (isVi
      ? "Không thể gửi yêu cầu hỗ trợ check-in khẩn."
      : "Unable to submit urgent check-in assistance request.")
  );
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
  const tr = (vi, en) => (isVi ? vi : en);

  const matchingInitial =
    initialCoverage &&
    (!date ||
      !initialCoverage.date ||
      String(initialCoverage.date).slice(0, 10) === String(date).slice(0, 10))
      ? initialCoverage
      : null;

  const [coverage, setCoverage] = useState(matchingInitial);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);

  useEffect(() => {
    setCoverage(matchingInitial);
  }, [matchingInitial]);

  useEffect(() => {
    if (matchingInitial || !facilityId) return;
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
  }, [matchingInitial, facilityId, date]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, submitting]);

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
      setSubmitError(mapUrgentError(err, isVi));
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === "quote") {
    const shiftCount = coverage.assignedShiftCountOnDate || shifts.length;
    return (
      <div className="space-y-2 text-xs">
        {!hasAssignedShift ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">warning</span>
              <div>
                <p className="font-bold">
                  {tr(
                    "Cơ sở chưa có ca trực phân công vào ngày nhận kho dự kiến",
                    "No staff shifts scheduled on the selected move-in date"
                  )}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed">
                  {isVi
                    ? coverage.warningMessage ||
                      "Bạn vẫn có thể đặt thuê kho, tuy nhiên cơ sở hiện chưa xếp nhân sự trực vào ngày đã chọn."
                    : "You can still place this reservation, though no staff shifts are currently assigned for the selected date."}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[16px] text-blue-600">schedule</span>
              <span>
                {isVi
                  ? `Khung giờ ca trực dự kiến (${shiftCount} ca):`
                  : `Scheduled shift hours (${shiftCount} ${shiftCount === 1 ? "shift" : "shifts"}):`}
              </span>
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
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            hasAssignedShift
              ? "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          }`}
        >
          <span className="material-symbols-outlined text-[13px]">event_available</span>
          {hasAssignedShift
            ? isVi
              ? `Lịch trực ngày nhận kho: Đã phân công ${coverage.assignedShiftCountOnDate || shifts.length} ca`
              : `Move-in date schedule: ${coverage.assignedShiftCountOnDate || shifts.length} shift(s) assigned`
            : tr("Lịch trực ngày nhận kho: Chưa có ca phân công", "Move-in date schedule: No shifts assigned")}
        </span>

        <span
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            hasActiveStaff
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          }`}
        >
          <span className="material-symbols-outlined text-[13px]">
            {hasActiveStaff ? "verified_user" : "person_off"}
          </span>
          {hasActiveStaff
            ? isVi
              ? `Tại quầy: Đang có ${coverage.activeStaffOnShiftNowCount || 1} nhân viên trực`
              : `At counter: ${coverage.activeStaffOnShiftNowCount || 1} staff currently on duty`
            : tr(
                "Tại quầy: Chưa có nhân viên điểm danh trực lúc này",
                "At counter: No checked-in staff on duty right now"
              )}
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
        {tr(
          "Mã PIN mở cửa chỉ được cấp sau khi nhân viên cơ sở hoàn tất đối chiếu CCCD và bàn giao trực tiếp tại quầy.",
          "Keypad PIN access is only activated after on-site ID verification and physical handover at the facility counter."
        )}
      </p>

      {createdResult?.ticket && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 space-y-1">
          <p className="font-bold">
            {tr(
              `Đã gửi yêu cầu hỗ trợ check-in khẩn #${createdResult.ticket.ticketNo}`,
              `Urgent check-in request #${createdResult.ticket.ticketNo} submitted`
            )}
          </p>
          <p className="text-[11px]">
            {tr(
              "Quản lý và nhân viên cơ sở đã nhận thông báo điều phối.",
              "Facility manager and staff have been notified."
            )}{" "}
            {createdResult.nextAllowedAt
              ? tr(
                  `Có thể gửi lại sau ${new Date(createdResult.nextAllowedAt).toLocaleTimeString("vi-VN")}.`,
                  `Next request allowed after ${new Date(createdResult.nextAllowedAt).toLocaleTimeString("en-US")}.`
                )
              : ""}
          </p>
          <Link to="/support" className="inline-block text-[11px] font-bold text-emerald-700 dark:text-emerald-300 underline">
            {tr("Xem chi tiết ticket hỗ trợ →", "View support ticket details →")}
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
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">campaign</span>
            {tr("Yêu cầu hỗ trợ check-in khẩn", "Request Urgent Check-in Assistance")}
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
                  <h3 className="text-base font-extrabold text-[#0B1C30] dark:text-[#F4F4F5]">
                    {tr("Yêu cầu hỗ trợ check-in khẩn", "Urgent Check-in Assistance")}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                    {tr(
                      "Gửi cảnh báo khẩn tới Quản lý & Nhân viên cơ sở để hỗ trợ bàn giao kho trực tiếp tại quầy.",
                      "Notify facility manager and staff for immediate on-site handover assistance."
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !submitting && setModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              {submitError && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#991B1B] dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleUrgentSubmit} className="space-y-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-slate-700 dark:text-zinc-300">
                    {tr("Số điện thoại liên hệ (tùy chọn)", "Contact phone (optional)")}
                  </span>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder={tr("VD: 0909123456", "e.g. 0909123456")}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-rose-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 dark:text-zinc-300">
                    {tr("Ghi chú tình trạng hiện tại (tùy chọn)", "Current situation note (optional)")}
                  </span>
                  <textarea
                    rows="3"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={tr(
                      "VD: Tôi đang đứng trước cổng kho cần nhận phòng...",
                      "e.g. I am waiting at the facility entrance for check-in..."
                    )}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-rose-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 cursor-pointer"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="whitespace-nowrap rounded-xl bg-[#DC2626] px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting
                      ? tr("Đang gửi...", "Submitting...")
                      : tr("Gửi yêu cầu khẩn", "Send Urgent Request")}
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
