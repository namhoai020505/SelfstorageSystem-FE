import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import staffRentalApi from "../services/api/staffRentalApi";
import { useLanguage } from "../context/LanguageContext";

export default function StaffAgreementStoredItemsModal({
  open,
  agreementId,
  agreementNo,
  onClose,
  onVerified,
}) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [tab, setTab] = useState("items");
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [verifyingItem, setVerifyingItem] = useState(null);
  const [inspectionId, setInspectionId] = useState("");
  const [verificationNote, setVerificationNote] = useState("");
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState("");

  useEffect(() => {
    if (!open || !agreementId) return;
    let active = true;
    setLoading(true);
    setError("");
    setVerifyingItem(null);

    Promise.all([
      staffRentalApi.getAgreementStoredItems(agreementId),
      staffRentalApi.getAgreementStoredItemHistory(agreementId),
    ])
      .then(([itemsRes, historyRes]) => {
        if (!active) return;
        const list = Array.isArray(itemsRes) ? itemsRes : (itemsRes?.items || []);
        setItems(list);
        setHistory(Array.isArray(historyRes) ? historyRes : []);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 403 || String(err?.code || "").includes("NotAssignedToFacility")) {
          setError(tr("Bạn không có quyền truy cập hàng lưu kho của cơ sở này.", "You do not have permission to access stored items for this facility."));
        } else {
          setError(err?.message || tr("Không thể tải danh mục hàng lưu kho.", "Unable to load stored items."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, agreementId]);

  if (!open) return null;

  const openVerifyForm = (item) => {
    setVerifyingItem(item);
    setInspectionId("");
    setVerificationNote(item.verificationNote || "");
    setVerifyError("");
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyingItem || verifySubmitting) return;
    if (verificationNote.length > 500) {
      setVerifyError(tr("Ghi chú xác minh tối đa 500 ký tự.", "Verification note must be 500 characters or fewer."));
      return;
    }

    setVerifySubmitting(true);
    setVerifyError("");
    try {
      const payload = {
        verificationNote: verificationNote.trim() || null,
      };
      if (inspectionId.trim()) {
        payload.inspectionId = Number(inspectionId.trim());
      }
      const updated = await staffRentalApi.verifyStoredItem(agreementId, verifyingItem.id, payload);
      setItems((prev) => prev.map((entry) => (entry.id === updated.id ? updated : entry)));
      const refreshedHistory = await staffRentalApi.getAgreementStoredItemHistory(agreementId).catch(() => null);
      if (Array.isArray(refreshedHistory)) setHistory(refreshedHistory);
      setVerifyingItem(null);
      if (onVerified) onVerified(updated);
    } catch (err) {
      const code = String(err?.code || err?.errorCode || err?.message || "");
      if (err?.status === 409 || code.includes("PhysicalInspectionRequired")) {
        setVerifyError(
          tr(
            "Hợp đồng chưa có biên bản kiểm tra thực tế hoàn tất. Vui lòng hoàn tất kiểm tra bàn giao/hiện trường trước khi xác minh món đồ.",
            "This agreement has no completed physical inspection report yet. Please complete a handover/on-site inspection before verifying stored items."
          )
        );
      } else if (err?.status === 403 || code.includes("NotAssignedToFacility")) {
        setVerifyError(tr("Bạn không có quyền xác minh hàng lưu kho của cơ sở này.", "You do not have permission to verify stored items for this facility."));
      } else {
        setVerifyError(err?.message || tr("Không thể xác minh món đồ.", "Unable to verify stored item."));
      }
    } finally {
      setVerifySubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-[#E4E4E7] bg-white p-6 text-[#0B1C30] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.10)] dark:border-zinc-800 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.60)]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {tr("Hàng lưu kho & Xác minh thực tế", "Stored Items & Physical Verification")}
            </h3>
            <p className="text-xs text-slate-500">
              {tr("Hợp đồng:", "Agreement:")} <span className="font-mono font-semibold text-slate-700">{agreementNo || `#${agreementId}`}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("items")}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 cursor-pointer transition ${
              tab === "items" ? "bg-zinc-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tr(`Hàng lưu kho (${items.length})`, `Stored Items (${items.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 cursor-pointer transition ${
              tab === "history" ? "bg-zinc-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tr(`Lịch sử khai báo (${history.length})`, `Declaration History (${history.length})`)}
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
          {loading ? (
            <p className="py-10 text-center text-slate-500">{tr("Đang tải dữ liệu...", "Loading data...")}</p>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 font-medium">{error}</div>
          ) : tab === "items" ? (
            <>
              {verifyingItem && (
                <form
                  onSubmit={handleVerifySubmit}
                  className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">
                      {tr("Xác minh món:", "Verify item:")} {verifyingItem.itemName} ({tr("SL:", "Qty:")} {verifyingItem.quantity})
                    </p>
                    <button
                      type="button"
                      onClick={() => setVerifyingItem(null)}
                      className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {tr("Đóng", "Close")}
                    </button>
                  </div>
                  {verifyError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-700 font-medium">
                      {verifyError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600">{tr("Mã biên bản kiểm tra (tùy chọn)", "Inspection ID (optional)")}</span>
                      <input
                        type="number"
                        min="1"
                        value={inspectionId}
                        onChange={(e) => setInspectionId(e.target.value)}
                        placeholder={tr("Mặc định biên bản mới nhất", "Defaults to latest inspection")}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="text-[11px] font-semibold text-slate-600">
                        {tr("Ghi chú xác minh", "Verification note")} ({verificationNote.length}/500)
                      </span>
                      <input
                        type="text"
                        maxLength={500}
                        value={verificationNote}
                        onChange={(e) => setVerificationNote(e.target.value)}
                        placeholder={tr("VD: Đã đối chiếu bên ngoài 01 két sắt khóa kín; không kiểm đếm bên trong.", "e.g., Externally verified 01 sealed safe box; interior not opened.")}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setVerifyingItem(null)}
                      className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {tr("Hủy", "Cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={verifySubmitting}
                      className="whitespace-nowrap rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {verifySubmitting ? tr("Đang xác minh...", "Verifying...") : tr("Xác nhận đã kiểm tra", "Confirm Verified")}
                    </button>
                  </div>
                </form>
              )}

              {items.length === 0 ? (
                <p className="py-10 text-center text-slate-500">{tr("Hợp đồng chưa có hàng lưu kho nào được khai báo.", "No stored items declared for this agreement yet.")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                        <th className="px-3 py-2">{tr("Tên vật phẩm", "Item Name")}</th>
                        <th className="px-3 py-2 text-center">{tr("SL", "Qty")}</th>
                        <th className="px-3 py-2">{tr("Trạng thái xác minh", "Verification Status")}</th>
                        <th className="px-3 py-2 text-right">{tr("Thao tác", "Action")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item) => {
                        const isVerified = item.verificationStatus === "verified";
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900">{item.itemName}</div>
                              <div className="text-[11px] text-slate-500">{item.category || tr("Chung", "General")}</div>
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold text-slate-800">{item.quantity}</td>
                            <td className="px-3 py-2.5">
                              {isVerified ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                    {tr("Đã xác minh", "Verified")} • {item.verifiedByName || tr("Nhân viên", "Staff")}
                                    {item.verifiedAt ? ` (${new Date(item.verifiedAt).toLocaleString(isVi ? "vi-VN" : "en-US")})` : ""}
                                  </span>
                                  {item.verificationNote && (
                                    <p className="text-[11px] text-slate-500 italic">{item.verificationNote}</p>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                  {tr("Chưa xác minh", "Unverified")}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => openVerifyForm(item)}
                                className="whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                              >
                                {isVerified ? tr("Xác minh lại", "Re-verify") : tr("Xác minh món này", "Verify Item")}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : history.length === 0 ? (
            <p className="py-10 text-center text-slate-500">{tr("Chưa có lịch sử thay đổi.", "No change history yet.")}</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((entry) => (
                <div key={entry.auditLogId} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      <span className="rounded bg-zinc-900 text-white px-1.5 py-0.5 text-[10px]">{entry.action}</span>
                      <span>{entry.actorName || `${tr("Người dùng", "User")} #${entry.actorUserId}`}</span>
                      <span className="text-[11px] font-normal text-slate-500">({entry.actorRole})</span>
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {entry.occurredAt ? new Date(entry.occurredAt).toLocaleString(isVi ? "vi-VN" : "en-US") : ""}
                    </span>
                  </div>
                  {entry.oldValuesJson && (
                    <p className="text-[11px] text-slate-600 break-all">
                      <strong>{tr("Trước:", "Before:")}</strong> {entry.oldValuesJson}
                    </p>
                  )}
                  {entry.newValuesJson && (
                    <p className="text-[11px] text-slate-600 break-all">
                      <strong>{tr("Sau:", "After:")}</strong> {entry.newValuesJson}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
