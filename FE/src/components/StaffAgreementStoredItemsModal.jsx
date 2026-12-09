import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import staffRentalApi from "../services/api/staffRentalApi";

function formatStoredItemAuditJson(rawJson) {
  if (!rawJson) return "";
  try {
    const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    if (!parsed || typeof parsed !== "object") return String(rawJson);
    const parts = [];
    const name = parsed.itemName ?? parsed.ItemName;
    const qty = parsed.quantity ?? parsed.Quantity;
    const cat = parsed.category ?? parsed.Category;
    const status = parsed.verificationStatus ?? parsed.VerificationStatus;
    const note = parsed.verificationNote ?? parsed.VerificationNote;
    if (name != null) parts.push(`Tên: ${name}`);
    if (qty != null) parts.push(`SL: ${qty}`);
    if (cat) parts.push(`Phân loại: ${cat}`);
    if (status) parts.push(`Xác minh: ${status === "verified" ? "Đã xác minh" : "Chưa xác minh"}`);
    if (note) parts.push(`Ghi chú: ${note}`);
    return parts.length > 0 ? parts.join(" · ") : String(rawJson);
  } catch {
    return String(rawJson);
  }
}

export default function StaffAgreementStoredItemsModal({
  open,
  agreementId,
  agreementNo,
  onClose,
  onVerified,
}) {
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
          setError("Bạn không có quyền truy cập hàng lưu kho của cơ sở này.");
        } else {
          setError(err?.message || "Không thể tải danh mục hàng lưu kho.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, agreementId]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !verifySubmitting) {
        if (verifyingItem) setVerifyingItem(null);
        else onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, verifySubmitting, verifyingItem, onClose]);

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
      setVerifyError("Ghi chú xác minh tối đa 500 ký tự.");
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
          "Hợp đồng chưa có biên bản kiểm tra thực tế hoàn tất. Vui lòng hoàn tất kiểm tra bàn giao/hiện trường trước khi xác minh món đồ."
        );
      } else if (err?.status === 403 || code.includes("NotAssignedToFacility")) {
        setVerifyError("Bạn không có quyền xác minh hàng lưu kho của cơ sở này.");
      } else {
        setVerifyError(err?.message || "Không thể xác minh món đồ.");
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
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-zinc-100">
              Hàng lưu kho & Xác minh thực tế
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Hợp đồng: <span className="font-mono font-semibold text-slate-700 dark:text-zinc-200">{agreementNo || `#${agreementId}`}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("items")}
            className={`rounded-lg px-3 py-1.5 cursor-pointer transition ${
              tab === "items"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            }`}
          >
            Hàng lưu kho ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`rounded-lg px-3 py-1.5 cursor-pointer transition ${
              tab === "history"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            }`}
          >
            Lịch sử khai báo ({history.length})
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
          {loading ? (
            <p className="py-10 text-center text-slate-500 dark:text-zinc-400">Đang tải dữ liệu...</p>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 font-medium dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>
          ) : tab === "items" ? (
            <>
              {verifyingItem && (
                <form
                  onSubmit={handleVerifySubmit}
                  className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-3 dark:border-blue-500/30 dark:bg-blue-950/30"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900 dark:text-zinc-100">
                      Xác minh món: {verifyingItem.itemName} (SL: {verifyingItem.quantity})
                    </p>
                    <button
                      type="button"
                      onClick={() => setVerifyingItem(null)}
                      className="text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-semibold cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  {verifyError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-700 font-medium dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                      {verifyError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">Mã biên bản kiểm tra (tùy chọn)</span>
                      <input
                        type="number"
                        min="1"
                        value={inspectionId}
                        onChange={(e) => setInspectionId(e.target.value)}
                        placeholder="Mặc định biên bản mới nhất"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        Ghi chú xác minh ({verificationNote.length}/500)
                      </span>
                      <input
                        type="text"
                        maxLength={500}
                        value={verificationNote}
                        onChange={(e) => setVerificationNote(e.target.value)}
                        placeholder="VD: Đã đối chiếu bên ngoài 01 két sắt khóa kín; không kiểm đếm bên trong."
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setVerifyingItem(null)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={verifySubmitting}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {verifySubmitting ? "Đang xác minh..." : "Xác nhận đã kiểm tra"}
                    </button>
                  </div>
                </form>
              )}

              {items.length === 0 ? (
                <p className="py-10 text-center text-slate-500 dark:text-zinc-400">Hợp đồng chưa có hàng lưu kho nào được khai báo.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                        <th className="px-3 py-2">Tên vật phẩm</th>
                        <th className="px-3 py-2 text-center">SL</th>
                        <th className="px-3 py-2">Trạng thái xác minh</th>
                        <th className="px-3 py-2 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {items.map((item) => {
                        const isVerified = item.verificationStatus === "verified";
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40">
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900 dark:text-zinc-100">{item.itemName}</div>
                              <div className="text-[11px] text-slate-500 dark:text-zinc-400">{item.category || "Chung"}</div>
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold tabular-nums text-slate-800 dark:text-zinc-200">{item.quantity}</td>
                            <td className="px-3 py-2.5">
                              {isVerified ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    Đã xác minh • {item.verifiedByName || "Nhân viên"}
                                    {item.verifiedAt ? ` (${new Date(item.verifiedAt).toLocaleString("vi-VN")})` : ""}
                                  </span>
                                  {item.verificationNote && (
                                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 italic">{item.verificationNote}</p>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  Chưa xác minh
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => openVerifyForm(item)}
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                              >
                                {isVerified ? "Xác minh lại" : "Xác minh món này"}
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
            <p className="py-10 text-center text-slate-500 dark:text-zinc-400">Chưa có lịch sử thay đổi.</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((entry) => (
                <div key={entry.auditLogId} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1 dark:border-zinc-800 dark:bg-zinc-900/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-zinc-100">
                      <span className="rounded bg-zinc-900 text-white px-1.5 py-0.5 text-[10px] dark:bg-zinc-100 dark:text-zinc-900">{entry.action}</span>
                      <span>{entry.actorName || `User #${entry.actorUserId}`}</span>
                      <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400">({entry.actorRole})</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                      {entry.occurredAt ? new Date(entry.occurredAt).toLocaleString("vi-VN") : ""}
                    </span>
                  </div>
                  {entry.oldValuesJson && (
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 break-words">
                      <strong className="text-slate-800 dark:text-zinc-200">Trước:</strong>{" "}
                      {formatStoredItemAuditJson(entry.oldValuesJson)}
                    </p>
                  )}
                  {entry.newValuesJson && (
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 break-words">
                      <strong className="text-slate-800 dark:text-zinc-200">Sau:</strong>{" "}
                      {formatStoredItemAuditJson(entry.newValuesJson)}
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
