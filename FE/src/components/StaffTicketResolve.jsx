import { useId, useRef, useState } from "react";
import staffSupportService from "../api/staffSupportService";
import { useLanguage } from "../context/LanguageContext";

export default function StaffTicketResolve({ ticketId, onResolved }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const fieldId = useId();
  const lock = useRef(false);
  const [resolution, setResolution] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completedResult, setCompletedResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current || completedResult) return;
    setError("");
    if (!resolution.trim()) {
      setError(t("staff.describe_work_required", tr("Vui lòng mô tả chi tiết công việc đã thực hiện để hoàn tất yêu cầu này.", "Please describe the work completed to resolve this ticket.")));
      return;
    }
    lock.current = true;
    setSubmitting(true);
    let result = null;
    try {
      result = await staffSupportService.completeTicket(ticketId, {
        resolution: resolution.trim(),
      });
      setCompletedResult(result || { status: "completed" });
    } catch (err) {
      setError(err.message || t("staff.complete_error", tr("Không thể hoàn tất ticket này. Vui lòng thử lại.", "Unable to complete this ticket. Please try again.")));
      lock.current = false;
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    if (onResolved) {
      onResolved(result);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={submitting} className="mt-4 border-t border-zinc-200 dark:border-zinc-800 pt-4 text-sm">
      <fieldset disabled={submitting || Boolean(completedResult)} className="space-y-3">
        <div className="flex items-center justify-between">
          <label htmlFor={fieldId} className="block font-semibold text-zinc-900 dark:text-zinc-100">
            {t("staff.complete_ticket_title", tr("Hoàn tất yêu cầu / Ghi nhận kết quả xử lý *", "Complete Request / Record Resolution *"))}
          </label>
        </div>

        <textarea
          id={fieldId}
          rows={3}
          required
          value={resolution}
          onChange={(event) => {
            setResolution(event.target.value);
            setError("");
          }}
          placeholder={t("staff.resolution_placeholder", tr("Mô tả công việc dọn dẹp, sửa chữa hoặc kiểm tra đã hoàn thành...", "Describe the cleaning, repair, or inspection work completed..."))}
          className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/80 p-3 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 dark:focus:ring-zinc-100/10 transition"
        />

        {error && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={!resolution.trim() || Boolean(completedResult)}
          className="whitespace-nowrap rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-xs font-bold shadow-xs transition hover:bg-zinc-800 dark:hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {submitting
            ? t("common.processing", tr("Đang xử lý...", "Processing..."))
            : completedResult
            ? t("status.completed", tr("Đã hoàn thành", "Completed"))
            : t("staff.complete_btn", tr("Hoàn tất yêu cầu & Mở khóa ô kho", "Complete Request & Unlock Unit"))}
        </button>
      </fieldset>

      {completedResult && (
        <div className="mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-3.5 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
          <p role="status" className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            ✓ {t("staff.completed_success", tr("Yêu cầu đã hoàn tất xử lý thành công!", "Ticket completed successfully!"))}
          </p>
          {completedResult.unlockedUnitCode && (
            <p className="mt-1 text-zinc-700 dark:text-zinc-300">
              🔓 {t("staff.unlocked_unit", tr("Ô kho", "Unit"))} <strong>{completedResult.unlockedUnitCode}</strong>{" "}
              {t("staff.unit_restored", tr("đã được tự động mở khóa và khôi phục trạng thái khả dụng.", "has been automatically unlocked and restored to available status."))}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
