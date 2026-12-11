import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";
import adminUserService from "../api/adminUserService";

export default function AdminUserStatusForm({
  user, onUpdated, onSavingChange, disabled = false, compact = false }) {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const statusOptions = [
    ["active", tr("Đang hoạt động", "Active")],
    ["disabled", tr("Vô hiệu hóa", "Disabled")],
    ["locked", tr("Đã khóa", "Locked")],
  ];

  const [status, setStatus] = useState(user.status);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setStatus(user.status);
  }, [user.status]);

  async function submit(event) {
    event.preventDefault();
    if (disabled || submitting.current || status === user.status) return;
    submitting.current = true;
    setSaving(true);
    onSavingChange(true);
    setError("");
    setNotice("");
    let updated;
    try {
      updated = await adminUserService.updateStatus(user.id, { status, reason: reason.trim() });
    } catch (err) {
      if (mounted.current)
        setError(
          err.status === 404
            ? tr("Không tìm thấy người dùng.", "User not found.")
            : err.message || tr("Không thể cập nhật trạng thái người dùng.", "Failed to update user status.")
        );
      return;
    } finally {
      submitting.current = false;
      if (mounted.current) {
        setSaving(false);
        onSavingChange(false);
      }
    }
    window.dispatchEvent(new Event("admin-data-changed"));
    if (mounted.current) {
      setStatus(updated.status);
      setReason("");
      setNotice(tr("Cập nhật trạng thái tài khoản thành công.", "User status updated successfully."));
      setTimeout(() => setNotice(""), 3500);
      onUpdated(updated);
    }
  }

  const isChanged = status !== user.status;

  const formBody = (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
        <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
          {tr("Truy cập & Trạng thái tài khoản", "Account Access & Status")}
        </h3>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="reference-error mb-3 !p-3">
          <AlertTriangle size={16} className="shrink-0" />
          <div>
            <strong className="text-xs">{tr("Lỗi cập nhật trạng thái", "Status Update Error")}</strong>
            <p className="text-xs">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-200 mb-1">
            {tr("Trạng thái tài khoản", "Account Status")}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {statusOptions.map(([value, label]) => {
              const isSelected = status === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={disabled || saving}
                  onClick={() => setStatus(value)}
                  className={`rounded-lg border py-2 px-1 text-xs font-bold transition-all cursor-pointer truncate ${
                    isSelected
                      ? value === "active"
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-200 dark:ring-emerald-900"
                        : value === "locked"
                        ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 ring-2 ring-amber-200 dark:ring-amber-900"
                        : "border-slate-500 dark:border-zinc-500 bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 ring-2 ring-slate-300 dark:ring-zinc-700"
                      : "border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-200 mb-1">
            {tr("Lý do / Ghi chú kiểm toán", "Reason / Audit Note")}{" "}
            {isChanged && <span className="text-blue-600 dark:text-blue-400">*</span>}
          </label>
          <input
            type="text"
            value={reason}
            disabled={disabled || saving}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tr(
              "VD: Xác minh bảo mật, yêu cầu từ khách hàng...",
              "e.g. Security verification, customer request..."
            )}
            className="reference-input"
          />
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={disabled || saving || !isChanged}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition whitespace-nowrap ${
              isChanged
                ? "bg-blue-600 text-white shadow-sm hover:bg-blue-700 cursor-pointer"
                : "bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-not-allowed"
            }`}
          >
            {saving ? tr("Đang lưu...", "Saving...") : tr("Lưu trạng thái", "Save Status")}
          </button>
        </div>
      </form>
    </div>
  );

  if (compact) {
    return formBody;
  }

  return (
    <section className="reference-card mb-5 p-5">
      {formBody}
    </section>
  );
}
