import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState, useMemo } from "react";
import managerTicketService from "../api/managerTicketService";
import staffFacilityService from "../api/staffFacilityService";

// Tách mã kho và hậu tố trạng thái (ví dụ: "A-906-PENDING-INSPECT" -> code: "A-906", badge: "Chờ kiểm tra")
function formatUnitCodeDisplay(rawCode, isVi = true) {
  if (!rawCode) return { code: "—", badge: null };
  const str = String(rawCode).trim();
  const match = str.match(/^(.*?)(?:-(PENDING-INSPECT|OCCUPIED|AVAILABLE|MAINTENANCE|CLEANING))$/i);
  if (match) {
    const code = match[1];
    const suffix = match[2].toUpperCase();
    let badgeLabel = suffix;
    let badgeClass = "bg-slate-100 text-slate-700 border-slate-200";
    if (suffix === "PENDING-INSPECT") {
      badgeLabel = isVi ? "Chờ kiểm tra" : "Pending Inspection";
      badgeClass = "bg-amber-100 text-amber-800 border-amber-300";
    } else if (suffix === "OCCUPIED") {
      badgeLabel = isVi ? "Đang thuê" : "Occupied";
      badgeClass = "bg-blue-100 text-blue-800 border-blue-300";
    } else if (suffix === "AVAILABLE") {
      badgeLabel = isVi ? "Khả dụng" : "Available";
      badgeClass = "bg-emerald-100 text-emerald-800 border-emerald-300";
    } else if (suffix === "MAINTENANCE") {
      badgeLabel = isVi ? "Bảo trì" : "Maintenance";
      badgeClass = "bg-rose-100 text-rose-800 border-rose-300";
    } else if (suffix === "CLEANING") {
      badgeLabel = isVi ? "Đang dọn dẹp" : "Cleaning";
      badgeClass = "bg-sky-100 text-sky-800 border-sky-300";
    }
    return { code, badge: { label: badgeLabel, className: badgeClass } };
  }
  return { code: str, badge: null };
}

function getReassignReasons(isVi) {
  return [
    { key: "severe", label: isVi ? "Sự cố hư hỏng nặng (Cần đổi kho)" : "Severe damage incident (Relocation required)" },
    { key: "moisture", label: isVi ? "Kho bị ẩm mốc, thấm dột trần / sàn" : "Unit dampness, mold, or roof/floor leak" },
    { key: "door", label: isVi ? "Kẹt cửa kho / Hỏng khóa không khắc phục tại chỗ được" : "Jammed door / broken lock unfixable on-site" },
    { key: "maintenance", label: isVi ? "Lý do kỹ thuật / bảo trì định kỳ cơ sở" : "Technical / scheduled facility maintenance" },
    { key: "other", label: isVi ? "Lý do khác (Nhập chi tiết)..." : "Other reason (Enter details)..." },
  ];
}

function getRefundReasons(isVi) {
  return [
    { key: "out_of_units", label: isVi ? "Cơ sở hết kho thay thế sự cố, không thể tiếp tục bàn giao kho" : "No replacement units available at facility; unable to hand over" },
    { key: "customer_declined", label: isVi ? "Khách hàng không đồng ý đổi sang loại kho khác do sự cố" : "Customer declined switching to a different unit type after incident" },
    { key: "damaged_at_handover", label: isVi ? "Kho bị hỏng hóc nghiêm trọng tại thời điểm nhận kho" : "Unit severely damaged at move-in handover" },
    { key: "other", label: isVi ? "Lý do khác (Nhập chi tiết)..." : "Other reason (Enter details)..." },
  ];
}

// Trích xuất số diện tích (m²) từ chuỗi kích thước/tên loại kho
function extractAreaNumber(unit) {
  if (!unit) return 0;
  if (unit.area && typeof unit.area === "number") return unit.area;
  const text = `${unit.dimensions || ""} ${unit.unitTypeName || ""} ${unit.typeName || ""}`;
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:m2|m²)/i);
  if (match) return parseFloat(match[1]);
  return 0;
}

export default function EmergencyReassignModal({

  isOpen,

  onClose,
  onSuccess,
  ticket = null,
  agreement = null,
  agreementId = null,
  facilityId = null,
  unitTypeId = null,
  oldUnitCode = null,
}) {
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const reassignReasonOptions = useMemo(() => getReassignReasons(isVi), [isVi]);
  const refundReasonOptions = useMemo(() => getRefundReasons(isVi), [isVi]);
  const [allUnits, setAllUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [allowCrossType, setAllowCrossType] = useState(false);
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [reason, setReason] = useState("severe");
  const [customReason, setCustomReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successResult, setSuccessResult] = useState(null);

  // Chế độ Hủy hợp đồng & Hoàn tiền 100%
  const [showRefundConfirm, setShowRefundConfirm] = useState(false);
  const [refundReason, setRefundReason] = useState("out_of_units");
  const [refundCustomReason, setRefundCustomReason] = useState("");
  const [refundNotes, setRefundNotes] = useState("");
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [refundSuccessResult, setRefundSuccessResult] = useState(null);

  // Extract strictly numeric agreement ID - NEVER fallback to ticket ID or ticket code
  const rawAgreementId =
    agreement?.id ||
    agreement?.agreementId ||
    ticket?.agreementId ||
    agreementId;

  const parsedId = Number(rawAgreementId);
  const effectiveAgreementId = !isNaN(parsedId) && parsedId > 0 ? parsedId : null;

  const effectiveAgreementNo =
    agreement?.agreementNo ||
    ticket?.agreementNo ||
    (effectiveAgreementId ? `AGR-${effectiveAgreementId}` : "—");

  const effectiveFacilityId =
    facilityId ||
    agreement?.facilityId ||
    ticket?.facilityId;

  const effectiveCustomerName =
    agreement?.customerName ||
    ticket?.customerName ||
    "—";

  const effectiveCustomerPhone =
    agreement?.customerPhone ||
    ticket?.customerPhone ||
    "—";

  const effectiveOldUnitCode =
    oldUnitCode ||
    agreement?.unitCode ||
    ticket?.unitCode ||
    "—";

  const effectiveOldUnitId =
    agreement?.unitId ||
    ticket?.unitId;

  const formattedOldUnit = useMemo(
    () => formatUnitCodeDisplay(effectiveOldUnitCode, isVi),
    [effectiveOldUnitCode, isVi]
  );

  // Resolve target unit type ID
  const initialUnitTypeId =
    unitTypeId ||
    agreement?.unitTypeId ||
    agreement?.unitType?.id ||
    ticket?.unitTypeId;

  // Fetch facility units
  useEffect(() => {
    if (!isOpen || !effectiveFacilityId) return;
    let active = true;
    setLoadingUnits(true);
    setError("");

    staffFacilityService
      .getUnits(Number(effectiveFacilityId))
      .then((units) => {
        if (!active) return;
        setAllUnits(Array.isArray(units) ? units : []);
      })
      .catch((err) => {
        if (active) setError(err.message || tr("Không thể tải danh sách ô kho tại cơ sở.", "Unable to load facility units."));
      })
      .finally(() => {
        if (active) setLoadingUnits(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, effectiveFacilityId]);

  // Determine current unit details and available units
  const { currentUnitTypeId, currentArea, availableSameTypeUnits, availableAllUnits } = useMemo(() => {
    let targetType = initialUnitTypeId;
    let currentUnit = null;

    if (allUnits.length > 0 && (effectiveOldUnitCode !== "—" || effectiveOldUnitId)) {
      currentUnit = allUnits.find(
        (u) =>
          (effectiveOldUnitId && String(u.unitId || u.id) === String(effectiveOldUnitId)) ||
          (effectiveOldUnitCode && (u.unitCode === effectiveOldUnitCode || u.unitCode === formattedOldUnit.code))
      );
      if (currentUnit && !targetType) {
        targetType = currentUnit.unitTypeId || currentUnit.typeId || currentUnit.type;
      }
    }

    const currArea = extractAreaNumber(currentUnit);

    const availableInFacility = allUnits.filter((u) => {
      const isAvailable = String(u.status || u.physicalStatus).toLowerCase() === "available";
      const isNotCurrent =
        u.unitCode !== effectiveOldUnitCode &&
        u.unitCode !== formattedOldUnit.code &&
        (!effectiveOldUnitId || String(u.unitId || u.id) !== String(effectiveOldUnitId));
      const matchesFacility =
        !effectiveFacilityId ||
        !u.facilityId ||
        String(u.facilityId) === String(effectiveFacilityId);

      return isAvailable && isNotCurrent && matchesFacility;
    });

    const sameType = availableInFacility.filter((u) =>
      targetType ? String(u.unitTypeId || u.typeId || u.type) === String(targetType) : true
    );

    // Sắp xếp danh sách mở rộng:
    // 1. Kho cùng loại lên đầu
    // 2. Kho có diện tích >= kho cũ (Miễn phí nâng cấp)
    // 3. Diện tích giảm dần
    const sortedAll = [...availableInFacility].sort((a, b) => {
      const aSame = targetType && String(a.unitTypeId || a.typeId || a.type) === String(targetType);
      const bSame = targetType && String(b.unitTypeId || b.typeId || b.type) === String(targetType);
      if (aSame && !bSame) return -1;
      if (!aSame && bSame) return 1;

      const aArea = extractAreaNumber(a);
      const bArea = extractAreaNumber(b);

      const aUpgrade = aArea >= currArea && currArea > 0;
      const bUpgrade = bArea >= currArea && currArea > 0;
      if (aUpgrade && !bUpgrade) return -1;
      if (!aUpgrade && bUpgrade) return 1;

      return bArea - aArea;
    });

    return {
      currentUnitTypeId: targetType,
      currentArea: currArea,
      availableSameTypeUnits: sameType,
      availableAllUnits: sortedAll,
    };
  }, [allUnits, initialUnitTypeId, effectiveOldUnitCode, effectiveOldUnitId, formattedOldUnit.code, effectiveFacilityId]);

  // Tự động bật mở rộng nếu không còn kho cùng loại nhưng còn các kho khác
  useEffect(() => {
    if (availableSameTypeUnits.length === 0 && availableAllUnits.length > 0) {
      setAllowCrossType(true);
    }
  }, [availableSameTypeUnits.length, availableAllUnits.length]);

  const displayUnits = allowCrossType ? availableAllUnits : availableSameTypeUnits;

  // Auto-select first available unit
  useEffect(() => {
    if (displayUnits.length > 0) {
      const exists = displayUnits.some((u) => String(u.unitId || u.id) === String(selectedUnitId));
      if (!exists) {
        setSelectedUnitId(String(displayUnits[0].unitId || displayUnits[0].id));
      }
    } else {
      setSelectedUnitId("");
    }
  }, [displayUnits, selectedUnitId]);

  // Reset modal state on open
  useEffect(() => {
    if (isOpen) {
      setSuccessResult(null);
      setRefundSuccessResult(null);
      setShowRefundConfirm(false);
      setError("");
      setCustomReason("");
      setNotes("");
      setRefundCustomReason("");
      setRefundNotes("");
      setAllowCrossType(false);
      if (ticket?.reportNote) {
        setReason("severe");
        setNotes(ticket.reportNote);
      } else {
        setReason("severe");
      }
      setRefundReason("out_of_units");
    }
  }, [isOpen, ticket]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!effectiveAgreementId) {
      setError(tr("Không tìm thấy mã hợp đồng để thực hiện đổi kho.", "Missing agreement ID to reassign unit."));
      return;
    }

    if (!selectedUnitId) {
      setError(tr("Vui lòng chọn một ô kho thay thế để điều chuyển.", "Please select a replacement unit."));
      return;
    }

    const selectedReasonObj = reassignReasonOptions.find((opt) => opt.key === reason);
    const finalReason = reason === "other" ? customReason.trim() : (selectedReasonObj?.label || reason);
    if (!finalReason) {
      setError(tr("Vui lòng nhập lý do điều chuyển.", "Please enter a reassignment reason."));
      return;
    }

    setSubmitting(true);
    setError("");

    const selectedUnit = displayUnits.find(
      (u) => String(u.unitId || u.id) === String(selectedUnitId)
    );
    const newUnitCode = selectedUnit?.unitCode || tr(`Kho #${selectedUnitId}`, `Unit #${selectedUnitId}`);

    try {
      const payload = {
        newUnitId: Number(selectedUnitId),
        reason: finalReason,
        priceAdjustment: 0,
        notes: notes.trim(),
        ticketId: ticket?.id || undefined,
      };

      const result = await managerTicketService.reassignUnit(effectiveAgreementId, payload);
      const outputResult = {
        ...(result || payload),
        oldUnitCode: formattedOldUnit.code,
        newUnitCode: result?.newUnitCode || newUnitCode,
        newPin: result?.newPinCode || result?.newPin || "",
      };

      setSuccessResult(outputResult);

      if (onSuccess) {
        onSuccess(outputResult);
      }
    } catch (err) {
      setError(err.message || tr("Không thể thực hiện đổi ô kho khẩn cấp.", "Unable to complete emergency unit reassignment."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmergencyCancelRefund(e) {
    e.preventDefault();
    if (!effectiveAgreementId) {
      setError(tr("Không tìm thấy mã hợp đồng để hủy và hoàn tiền.", "Missing agreement ID to cancel and refund."));
      return;
    }

    const selectedRefundObj = refundReasonOptions.find((opt) => opt.key === refundReason);
    const finalRefundReason = refundReason === "other" ? refundCustomReason.trim() : (selectedRefundObj?.label || refundReason);
    if (!finalRefundReason) {
      setError(tr("Vui lòng nhập lý do hủy hợp đồng & hoàn tiền.", "Please enter a cancellation & refund reason."));
      return;
    }

    setRefundSubmitting(true);
    setError("");

    try {
      const payload = {
        reason: finalRefundReason,
        notes: refundNotes.trim(),
        ticketId: ticket?.id || undefined,
      };

      const result = await managerTicketService.emergencyCancelAndRefund(effectiveAgreementId, payload);
      setRefundSuccessResult(result);

      if (onSuccess) {
        onSuccess({ cancelled: true, ...result });
      }
    } catch (err) {
      setError(err.message || tr("Không thể thực hiện hủy hợp đồng và hoàn tiền.", "Unable to cancel agreement and issue refund."));
    } finally {
      setRefundSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-reassign-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-rose-200 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-rose-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[24px] text-rose-600 animate-pulse">
                published_with_changes
              </span>
              <h2 id="emergency-reassign-modal-title" className="text-base font-extrabold text-rose-900">
                {showRefundConfirm
                  ? tr("Hủy hợp đồng & Hoàn tiền 100%", "Emergency Cancel & 100% Full Refund")
                  : tr("Đổi kho khẩn cấp", "Emergency Unit Reassignment")}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {showRefundConfirm
                ? tr(
                    "Phương án xử lý khẩn cấp khi cơ sở hết kho thay thế hoặc khách không đồng ý đổi loại kho.",
                    "Emergency fallback when no replacement units remain or the customer declines switching unit types."
                  )
                : tr(
                    "Điều phối chuyển kho tương đương cùng cơ sở cho khách hàng (0 VNĐ).",
                    "Relocate customer to an equivalent unit within the same facility (0 VND)."
                  )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting || refundSubmitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Success View: Cancel & Refund */}
        {refundSuccessResult ? (
          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 space-y-2.5 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                <span className="material-symbols-outlined text-amber-600 text-[22px]">assignment_turned_in</span>
                <span>{t("tickets.cancel_and_refund_success", tr("Hủy hợp đồng & Duyệt hoàn tiền 100% thành công!", "Agreement cancelled & 100% refund approved!"))}</span>
              </div>
              <p className="text-amber-900 leading-relaxed">
                {t("tickets.agreement_cancelled", tr("Hệ thống đã hủy hợp đồng", "Cancelled agreement"))}{" "}
                <strong>#{refundSuccessResult.agreementNo || effectiveAgreementNo}</strong>{" "}
                {t("tickets.and_auto_refund_100", tr("và tự động phê duyệt hoàn trả 100% với số tiền", "and auto-approved a 100% refund of"))}{" "}
                <strong>{(refundSuccessResult.totalRefundAmount || 0).toLocaleString(isVi ? "vi-VN" : "en-US")} {isVi ? "VNĐ" : "VND"}</strong>
              </p>

              <div className="grid grid-cols-2 gap-2 border-t border-amber-200 pt-2.5">
                <div>
                  <span className="text-slate-500 block text-[11px]">{tr("Kho sự cố:", "Affected Unit:")}</span>
                  <strong className="text-rose-800 text-sm">{tr("Kho", "Unit")} {refundSuccessResult.unitCode || formattedOldUnit.code}</strong>
                  <span className="block text-[10px] text-rose-600 font-semibold">→ {tr("Trạng thái: BẢO TRÌ", "Status: MAINTENANCE")}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">{tr("Trạng thái hợp đồng:", "Agreement Status:")}</span>
                  <strong className="text-amber-800 text-sm">{translateStatus("cancelled")}</strong>
                  <span className="block text-[10px] text-amber-700 font-semibold">→ {tr("Đã gửi thông báo cho khách", "Customer notified")}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap rounded-lg bg-amber-800 hover:bg-amber-900 px-4 py-2 font-bold text-white text-xs shadow-xs transition cursor-pointer"
              >
                {tr("Đóng", "Close")}
              </button>
            </div>
          </div>
        ) : successResult ? (
          /* Success View: Reassign */
          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 space-y-2.5 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
                <span className="material-symbols-outlined text-emerald-600 text-[22px]">task_alt</span>
                <span>{t("tickets.reassign_success", tr("Đổi kho khẩn cấp thành công!", "Emergency reassignment completed!"))}</span>
              </div>
              <p className="text-emerald-900 leading-relaxed">
                {t("modal.new_qr_activated", tr("Mã QR Gate Pass mới đã được kích hoạt.", "New Gate Pass QR code has been activated."))}
              </p>

              <div className="grid grid-cols-2 gap-2 border-t border-emerald-200 pt-2.5">
                <div>
                  <span className="text-slate-500 block text-[11px]">{tr("Kho cũ (Đã thu hồi):", "Old Unit (Revoked):")}</span>
                  <strong className="text-rose-800 text-sm">{tr("Kho", "Unit")} {successResult.oldUnitCode}</strong>
                  <span className="block text-[10px] text-rose-600 font-semibold">→ {tr("Trạng thái: BẢO TRÌ", "Status: MAINTENANCE")}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">{tr("Kho mới thay thế:", "New Replacement Unit:")}</span>
                  <strong className="text-emerald-800 text-sm">{tr("Kho", "Unit")} {successResult.newUnitCode}</strong>
                  <span className="block text-[10px] text-emerald-600 font-semibold">→ {tr("Trạng thái: ĐANG THUÊ", "Status: OCCUPIED")}</span>
                </div>
              </div>

              {/* Thông tin mã PIN / QR mới */}
              <div className="mt-2 rounded-xl bg-white p-3 border border-emerald-200 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 block">
                  {tr("Mã truy cập điện tử mới cấp cho khách hàng:", "New digital access credentials issued to customer:")}
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-600">{tr("Mã PIN mở khóa:", "Unlock PIN Code:")}</span>
                  <span className="font-mono text-base font-extrabold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                    {successResult.newPin}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 pt-1">
                  {tr(
                    "Mã QR Gate Pass mới đã được kích hoạt và đồng bộ lên ứng dụng của khách hàng.",
                    "The new Gate Pass QR code is active and synced to the customer's app."
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap rounded-lg bg-emerald-700 hover:bg-emerald-800 px-4 py-2 font-bold text-white text-xs shadow-xs transition cursor-pointer"
              >
                {tr("Đóng", "Close")}
              </button>
            </div>
          </div>
        ) : showRefundConfirm ? (
          /* Confirmation View: Cancel Agreement & 100% Refund */
          <form onSubmit={handleEmergencyCancelRefund} className="mt-4 space-y-4 text-xs">
            <div className="rounded-xl border border-rose-300 bg-rose-50/80 p-3.5 space-y-2 text-rose-950">
              <div className="flex items-center gap-1.5 font-bold text-rose-900">
                <span className="material-symbols-outlined text-[18px] text-rose-600">warning</span>
                <span>{tr("Phương án Hủy hợp đồng & Hoàn trả 100% tiền", "Cancel Agreement & 100% Full Refund")}</span>
              </div>
              <p className="text-xs text-rose-800 leading-relaxed">
                {isVi ? (
                  <>Áp dụng khi cơ sở <strong>hết sạch ô kho thay thế</strong> hoặc khách hàng không đồng ý đổi sang loại kho khác. Hệ thống sẽ tự động:</>
                ) : (
                  <>Use when the facility has <strong>no replacement units left</strong> or the customer declines another unit type. The system will automatically:</>
                )}
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[11px] text-rose-900">
                <li>
                  {isVi ? (
                    <>Chuyển ô kho gặp sự cố sang trạng thái <strong>MAINTENANCE</strong> (bảo trì).</>
                  ) : (
                    <>Set the damaged unit status to <strong>MAINTENANCE</strong>.</>
                  )}
                </li>
                <li>
                  {isVi ? (
                    <>Hủy hợp đồng <strong>#{effectiveAgreementNo}</strong> (Chuyển sang <strong>{translateStatus("cancelled")}</strong>).</>
                  ) : (
                    <>Cancel agreement <strong>#{effectiveAgreementNo}</strong> (Status: <strong>{translateStatus("cancelled")}</strong>).</>
                  )}
                </li>
                <li>
                  {tr(
                    "Thu hồi toàn bộ mã PIN / QR mở cửa hiện có của khách.",
                    "Revoke all active PIN / QR access credentials for the customer."
                  )}
                </li>
                <li>
                  {isVi ? (
                    <>Tự động lập và phê duyệt hoàn trả <strong>100% số tiền</strong> đã thanh toán của hợp đồng này.</>
                  ) : (
                    <>Automatically create and approve a <strong>100% refund</strong> of all payments for this agreement.</>
                  )}
                </li>
              </ul>
            </div>

            {/* Thông tin hợp đồng */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-[11px]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-500">{tr("Khách hàng:", "Customer:")}</span>{" "}
                  <strong className="text-slate-900">{effectiveCustomerName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{tr("Số điện thoại:", "Phone:")}</span>{" "}
                  <strong className="text-slate-900">{effectiveCustomerPhone}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{tr("Hợp đồng:", "Agreement:")}</span>{" "}
                  <strong className="text-slate-900 font-mono">{effectiveAgreementNo}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{tr("Kho sự cố:", "Affected Unit:")}</span>{" "}
                  <strong className="text-rose-700 font-bold">{tr("Kho", "Unit")} {formattedOldUnit.code}</strong>
                </div>
              </div>
            </div>

            {/* Lý do hủy hợp đồng */}
            <div>
              <label className="block font-bold text-slate-800 uppercase tracking-wide mb-1">
                {tr("Lý do hủy hợp đồng & Hoàn cọc 100% *", "Cancellation & 100% Refund Reason *")}
              </label>
              <SelectDropdown
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-rose-500 mb-2"
              >
                {refundReasonOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </SelectDropdown>

              {refundReason === "other" && (
                <input
                  type="text"
                  required
                  value={refundCustomReason}
                  onChange={(e) => setRefundCustomReason(e.target.value)}
                  placeholder={tr("Nhập lý do hủy và hoàn tiền cụ thể...", "Enter specific cancellation & refund reason...")}
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-rose-500"
                />
              )}
            </div>

            {/* Ghi chú thêm */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {tr("Ghi chú phê duyệt hoàn tiền:", "Refund Approval Notes:")}
              </label>
              <textarea
                rows={2}
                value={refundNotes}
                onChange={(e) => setRefundNotes(e.target.value)}
                placeholder={tr("Ghi chú thêm về thông tin tài khoản hoặc biên bản xử lý...", "Additional notes on payout account or incident report...")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-900 outline-none focus:border-rose-500 focus:bg-white"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-lg bg-rose-50 p-2.5 text-rose-700 font-semibold">
                {error}
              </div>
            )}

            {/* Footer Buttons for Cancel & Refund */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={refundSubmitting}
                onClick={() => {
                  setShowRefundConfirm(false);
                  setError("");
                }}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                <span>{tr("Quay lại đổi kho", "Back to Reassign")}</span>
              </button>

              <button
                type="submit"
                disabled={!effectiveAgreementId || refundSubmitting}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 font-bold text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">cancel_presentation</span>
                <span>
                  {refundSubmitting
                    ? tr("Đang hủy & hoàn tiền...", "Cancelling & refunding...")
                    : tr("Xác nhận Hủy HĐ & Hoàn tiền 100%", "Confirm Cancel & 100% Refund")}
                </span>
              </button>
            </div>
          </form>
        ) : (
          /* Reassign Form */
          <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
            {!effectiveAgreementId && (
              <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-800 text-xs flex items-start gap-2 shadow-xs">
                <span className="material-symbols-outlined text-rose-600 text-[18px] shrink-0 mt-0.5">error</span>
                <div>
                  <strong className="block font-bold">
                    {tr("Không tìm thấy mã hợp đồng hợp lệ", "Missing Valid Agreement ID")}
                  </strong>
                  <span>
                    {tr(
                      "Ticket sự cố này chưa được liên kết với một Hợp đồng thuê hợp lệ. Vui lòng kiểm tra lại trước khi thực hiện đổi kho khẩn cấp hoặc hủy hoàn tiền.",
                      "This incident ticket is not linked to a valid rental agreement. Please verify before reassigning or refunding."
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* Tóm tắt thông tin hiện tại */}
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2 text-rose-950">
              <div className="flex items-center gap-1.5 font-bold text-rose-900">
                <span className="material-symbols-outlined text-[16px] text-rose-600">info</span>
                <span>{tr("Thông tin hợp đồng & Ô kho hiện tại:", "Current Agreement & Unit Info:")}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500">{tr("Khách hàng:", "Customer:")}</span>{" "}
                  <strong className="text-slate-900">{effectiveCustomerName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{tr("Số điện thoại:", "Phone:")}</span>{" "}
                  <strong className="text-slate-900">{effectiveCustomerPhone}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{tr("Hợp đồng:", "Agreement:")}</span>{" "}
                  <strong className="text-slate-900 font-mono">{effectiveAgreementNo}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{tr("Kho hiện tại:", "Current Unit:")}</span>{" "}
                  <strong className="text-rose-700 font-bold">{tr("Kho", "Unit")} {formattedOldUnit.code}</strong>
                  {formattedOldUnit.badge && (
                    <span
                      className={`ml-1.5 inline-block whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-semibold border ${formattedOldUnit.badge.className}`}
                    >
                      {formattedOldUnit.badge.label}
                    </span>
                  )}
                </div>
              </div>
              {ticket?.reportNote && (
                <div className="mt-2 flex items-start gap-1.5 border-t border-rose-200/70 pt-2 text-[11px] text-slate-700">
                  <span className="material-symbols-outlined text-[15px] text-rose-500 shrink-0 mt-0.5">
                    edit_note
                  </span>
                  <div>
                    <span className="font-semibold text-rose-800 mr-1">{tr("Ghi chú từ Staff:", "Staff Note:")}</span>
                    <span>{ticket.reportNote}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Dropdown kho mới & Tùy chọn Mở rộng */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block font-bold text-slate-800 uppercase tracking-wide">
                  {tr("Chọn ô kho mới thay thế (Khả dụng) *", "Select Replacement Unit (Available) *")}
                </label>
                {availableSameTypeUnits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAllowCrossType((prev) => !prev)}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                  >
                    {allowCrossType
                      ? tr("Thu gọn về kho cùng loại", "Show same unit type only")
                      : tr("+ Mở rộng chọn kho khác / nâng cấp", "+ Expand to other types / upgrades")}
                  </button>
                )}
              </div>

              {loadingUnits ? (
                <p className="text-slate-400 italic">{tr("Đang tải danh sách kho trống tại cơ sở...", "Loading available units...")}</p>
              ) : (
                <>
                  {availableSameTypeUnits.length === 0 && !allowCrossType && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 text-xs space-y-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className="material-symbols-outlined text-[18px] text-amber-600">warning</span>
                        <span>
                          {tr(
                            `Hiện không còn ô kho khả dụng cùng loại (UnitTypeId${currentUnitTypeId ? `: #${currentUnitTypeId}` : ""})`,
                            `No available units of the same type (UnitTypeId${currentUnitTypeId ? `: #${currentUnitTypeId}` : ""})`
                          )}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-800">
                        {tr(
                          "Cơ sở đã hết kho trống cùng loại với kho của khách. Bấm tùy chọn bên dưới để mở rộng tìm kho khác hoặc nâng cấp miễn phí.",
                          "No available units match the customer's current type. Enable the option below to pick another type or offer a free upgrade."
                        )}
                      </p>
                    </div>
                  )}

                  {/* Nút gạt / Checkbox Mở rộng */}
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 cursor-pointer hover:bg-indigo-50 transition">
                    <input
                      type="checkbox"
                      checked={allowCrossType}
                      onChange={(e) => setAllowCrossType(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div className="text-[11px]">
                      <span className="font-bold text-indigo-950 block">
                        {tr(
                          "Mở rộng: Cho phép chọn ô kho loại khác / lớn hơn tại cơ sở",
                          "Expand: Allow selecting another unit type / larger unit at this facility"
                        )}
                      </span>
                      <span className="text-indigo-700">
                        {tr(
                          "Hỗ trợ đổi ngang 0 VNĐ do sự cố không thể bàn giao ô kho cùng loại (Ưu tiên ô kho diện tích lớn hơn).",
                          "Supports 0 VND relocation when no same-type unit is available (prioritizes larger floor area)."
                        )}
                      </span>
                    </div>
                  </label>

                  {displayUnits.length === 0 ? (
                    <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-900 text-xs">
                      {isVi ? (
                        <>Cơ sở này hiện không còn bất kỳ ô kho trống nào để thay thế! Vui lòng chọn phương án <strong>Hủy HĐ &amp; Hoàn tiền 100%</strong>.</>
                      ) : (
                        <>No available units remain at this facility! Please use <strong>Cancel Agreement &amp; 100% Refund</strong>.</>
                      )}
                    </div>
                  ) : (
                    <SelectDropdown
                      required
                      value={selectedUnitId}
                      onChange={(e) => setSelectedUnitId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-zinc-900 dark:border-zinc-100"
                    >
                      {displayUnits.map((unit) => {
                        const unitId = unit.unitId || unit.id;
                        const isSame =
                          currentUnitTypeId &&
                          String(unit.unitTypeId || unit.typeId || unit.type) === String(currentUnitTypeId);
                        const area = extractAreaNumber(unit);
                        let badgeTag = "";
                        if (isSame) {
                          badgeTag = tr("[Cùng loại]", "[Same Type]");
                        } else if (area >= currentArea && currentArea > 0) {
                          badgeTag = tr(`✨ Miễn phí nâng cấp (${area}m²)`, `✨ Free Upgrade (${area}m²)`);
                        } else {
                          badgeTag = tr(
                            `[Đổi ngang loại khác${area > 0 ? ` - ${area}m²` : ""}]`,
                            `[Cross-Type Swap${area > 0 ? ` - ${area}m²` : ""}]`
                          );
                        }

                        return (
                          <option key={unitId} value={unitId}>
                            {tr("Kho", "Unit")} {unit.unitCode} · {unit.unitTypeName || unit.type || tr("Tiêu chuẩn", "Standard")} {unit.dimensions ? `(${unit.dimensions})` : ""} · {tr("Tầng", "Floor")} {unit.floorNumber || "1"} — {badgeTag}
                          </option>
                        );
                      })}
                    </SelectDropdown>
                  )}
                </>
              )}
            </div>

            {/* Nhập Reason */}
            <div>
              <label className="block font-bold text-slate-800 uppercase tracking-wide mb-1">
                {tr("Lý do điều chuyển *", "Reassignment Reason *")}
              </label>
              <SelectDropdown
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-zinc-900 dark:border-zinc-100 mb-2"
              >
                {reassignReasonOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </SelectDropdown>

              {reason === "other" && (
                <input
                  type="text"
                  required
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder={tr("Nhập lý do điều chuyển cụ thể...", "Enter specific reassignment reason...")}
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-zinc-900 dark:border-zinc-100"
                />
              )}
            </div>

            {/* Ghi chú thêm */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {tr("Ghi chú bổ sung:", "Additional Notes:")}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr("Ghi chú thêm về hiện trạng hoặc chỉ dẫn cho khách...", "Additional condition notes or customer instructions...")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-900 outline-none focus:border-zinc-900 dark:border-zinc-100 focus:bg-white"
              />
            </div>

            {/* Cam kết / Xác nhận */}
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3.5 space-y-1.5 text-emerald-950">
              <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                <span className="material-symbols-outlined text-[18px] text-emerald-600">verified</span>
                <span>{tr("Xác nhận điều chuyển:", "Reassignment Guarantee:")}</span>
              </div>
              <p className="text-xs font-semibold text-emerald-800 leading-relaxed">
                {tr(
                  "“Chi phí chuyển đổi: 0 VNĐ – Giữ nguyên hạn hợp đồng & tiền cọc – Tự động cấp mã PIN/QR mới”",
                  "“Relocation fee: 0 VND – Existing contract term & deposit unchanged – New PIN/QR issued automatically”"
                )}
              </p>
              <p className="text-[11px] text-slate-600 border-t border-emerald-200/80 pt-1.5">
                {isVi ? (
                  <>Kho cũ sẽ tự động chuyển sang <strong className="text-rose-700">MAINTENANCE</strong> (bảo trì) và kho mới chuyển sang <strong className="text-emerald-700">OCCUPIED</strong> (đang thuê).</>
                ) : (
                  <>The old unit will automatically switch to <strong className="text-rose-700">MAINTENANCE</strong> and the new unit to <strong className="text-emerald-700">OCCUPIED</strong>.</>
                )}
              </p>
            </div>

            {error && (
              <div role="alert" className="rounded-lg bg-rose-50 p-2.5 text-rose-700 font-semibold">
                {error}
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              {/* Nút dự phòng: Hủy HĐ & Hoàn tiền 100% khi hết kho thay thế */}
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setShowRefundConfirm(true);
                }}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 px-3 py-1.5 font-bold text-[11px] transition cursor-pointer"
                title={tr(
                  "Sử dụng khi cơ sở hết kho thay thế hoặc khách không đồng ý đổi kho",
                  "Use when no replacement unit is available or the customer declines swapping"
                )}
              >
                <span className="material-symbols-outlined text-[15px] text-amber-700">cancel</span>
                <span>{tr("⚠️ Hết kho thay thế — Hủy HĐ & Hoàn tiền 100%", "⚠️ No Units Left — Cancel & 100% Refund")}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  id="btn-cancel-emergency-reassign"
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  id="btn-confirm-emergency-reassign"
                  type="submit"
                  disabled={!effectiveAgreementId || submitting || !selectedUnitId || displayUnits.length === 0}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 font-bold text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">published_with_changes</span>
                  <span>{submitting ? tr("Đang xử lý...", "Processing...") : tr("Xác nhận đổi kho khẩn cấp", "Confirm Emergency Reassign")}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
