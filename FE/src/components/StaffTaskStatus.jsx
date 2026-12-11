import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import staffTaskService from "../api/staffTaskService";

const STATUS_OPTIONS = [
  { value: "todo", vi: "Chưa bắt đầu", en: "To Do" },
  { value: "in_progress", vi: "Đang kiểm tra / Xử lý", en: "In Progress" },
  { value: "done", vi: "Đã khắc phục xong", en: "Resolved / Done" },
  { value: "blocked", vi: "Hư hỏng nặng - Báo Manager đổi kho", en: "Severe / Blocked - Request Relocation" },
];

function getAutoProgress(st) {
  switch (st) {
    case "done":
    case "completed":
      return 100;
    case "in_progress":
    case "blocked":
      return 50;
    case "todo":
    default:
      return 0;
  }
}

export default function StaffTaskStatus({ task, onUpdated }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const currentStatus = task.status === "completed" ? "done" : task.status;
  const isTaskInitiallyDone = currentStatus === "done";

  const [status, setStatus] = useState(
    STATUS_OPTIONS.some((o) => o.value === currentStatus) ? currentStatus : "in_progress"
  );
  const [reportNote, setReportNote] = useState("");
  const [isReopening, setIsReopening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    const s = task.status === "completed" ? "done" : task.status;
    setStatus(STATUS_OPTIONS.some((o) => o.value === s) ? s : "in_progress");
  }, [task.status]);

  const isDone = status === "done" || status === "completed";
  const derivedProgress = getAutoProgress(status);

  // Khóa thẻ sau khi đã hoàn thành (Done) - Chỉ hiển thị badge xanh trừ khi người dùng bấm Mở lại nhiệm vụ
  if (isTaskInitiallyDone && !isReopening) {
    return (
      <div className="w-full border-t border-slate-100 pt-2 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg shadow-2xs">
          {tr("✓ Đã hoàn thành", "✓ Completed")}
        </span>
        <button
          type="button"
          onClick={() => {
            setIsReopening(true);
            setStatus("in_progress");
            setSaved(false);
            setError("");
          }}
          className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 underline transition cursor-pointer whitespace-nowrap"
        >
          {tr("Mở lại nhiệm vụ", "Reopen task")}
        </button>
      </div>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setError("");
    setSaved(false);

    if (status === "blocked" && !reportNote.trim()) {
      setError(tr("Vui lòng nhập ghi chú chi tiết tình trạng hư hỏng nặng để báo cáo Manager đổi kho.", "Please enter severe damage details to escalate unit relocation to the Manager."));
      return;
    }

    const targetStatus = isDone ? "done" : status;
    const progressPercent = targetStatus === "done" ? 100 : derivedProgress;

    lock.current = true;
    setBusy(true);
    try {
      const updated = await staffTaskService.updateStatus(task.id, {
        status: targetStatus,
        progressPercent,
        reportNote: reportNote.trim() || undefined,
      });

      if (onUpdated) {
        onUpdated(updated);
      }

      const nextStatus = updated.status === "completed" ? "done" : updated.status;
      setStatus(nextStatus);
      setSaved(true);

      if (nextStatus === "done") {
        setIsReopening(false);
        setReportNote("");
      }
    } catch (err) {
      setError(err.message || tr("Không thể cập nhật nhiệm vụ.", "Unable to update task."));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      aria-label={tr(`Cập nhật nhiệm vụ ${task.id}`, `Update task ${task.id}`)}
      aria-busy={busy}
      className="w-full border-t border-[#dfe7f5] pt-3 text-xs space-y-2.5"
    >
      <fieldset disabled={busy} className="space-y-2.5">
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex flex-col gap-1 flex-1 min-w-[200px]">
            <span className="font-semibold text-slate-700">{t("common.status", tr("Trạng thái nghiệp vụ", "Status"))}</span>
            <SelectDropdown
              value={status}
              onChange={(event) => {
                const val = event.target.value;
                setStatus(val);
                setSaved(false);
                setError("");
              }}
              className="rounded-lg border border-slate-200 bg-white p-2 text-xs font-medium"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {isVi ? opt.vi : opt.en}
                </option>
              ))}
            </SelectDropdown>
          </label>

          <div className="flex flex-col gap-1">
            <span className="font-semibold text-slate-700">{t("staff.progress", tr("Tiến độ", "Progress"))}</span>
            <div className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center font-bold text-slate-800 text-xs">
              {derivedProgress}%
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="h-9 whitespace-nowrap rounded-lg bg-zinc-900 px-3.5 font-semibold text-white hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              {busy ? tr("Đang lưu...", "Saving...") : tr("Cập nhật nhiệm vụ", "Update Task")}
            </button>

            {isReopening && (
              <button
                type="button"
                onClick={() => {
                  setIsReopening(false);
                  setStatus("done");
                  setError("");
                }}
                className="h-9 whitespace-nowrap rounded-lg bg-slate-100 border border-slate-200 px-3 font-semibold text-slate-600 hover:bg-slate-200 transition cursor-pointer shrink-0"
              >
                {t("common.cancel", tr("Hủy", "Cancel"))}
              </button>
            )}
          </div>
        </div>

        {/* Ô nhập Ghi chú báo cáo tình trạng khi Đã xong hoặc Hư hỏng nặng */}
        {(status === "done" || status === "blocked") && (
          <div className="w-full flex flex-col gap-1 pt-1">
            <label className="font-semibold text-slate-700 flex items-center justify-between">
              <span>
                {t("staff.report_note", tr("Ghi chú báo cáo", "Report Note"))}{" "}
                {status === "blocked" ? (
                  <span className="text-rose-600 font-bold">{tr("* (Bắt buộc cho Manager đổi kho)", "* (Required for Manager relocation)")}</span>
                ) : (
                  <span className="text-slate-400 font-normal">{tr("(Tùy chọn)", "(Optional)")}</span>
                )}
              </span>
            </label>
            <textarea
              rows={2}
              value={reportNote}
              onChange={(e) => {
                setReportNote(e.target.value);
                setSaved(false);
                setError("");
              }}
              placeholder={
                status === "blocked"
                  ? tr("Ví dụ: Hỏng then cài và nẹp cửa rỉ sét nặng không thể sửa tại chỗ, đề nghị Manager đổi kho mới cho khách...", "e.g., Severely rusted door latch cannot be repaired on-site; requesting Manager to relocate unit...")
                  : tr("Ví dụ: Đã tra dầu bảo dưỡng và căn chỉnh then cài cửa, hoạt động trơn tru bình thường...", "e.g., Lubricated and aligned door latch, operating smoothly...")
              }
              className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:ring-1 focus:ring-zinc-900 focus:outline-hidden"
            />
          </div>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="text-xs font-semibold text-red-600">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-xs font-semibold text-green-700">
          ✓ {t("staff.task_updated", tr("Nhiệm vụ đã được cập nhật thành công.", "Task updated successfully."))}
        </p>
      )}
    </form>
  );
}
