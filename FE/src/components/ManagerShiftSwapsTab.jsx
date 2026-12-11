import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import managerService from "../api/managerCoreService";
import { useLanguage } from "../context/LanguageContext";

function getStatusMeta(status, isVi) {
  const map = {
    pending_peer: {
      label: isVi ? "Chờ đồng nghiệp xác nhận" : "Awaiting Peer Confirmation",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    },
    peer_accepted: {
      label: isVi ? "Chờ Manager duyệt" : "Awaiting Manager Approval",
      cls: "bg-blue-50 text-blue-800 border-blue-200",
    },
    peer_rejected: {
      label: isVi ? "Đồng nghiệp từ chối" : "Peer Rejected",
      cls: "bg-slate-100 text-slate-600 border-slate-200",
    },
    manager_approved: {
      label: isVi ? "Đã duyệt & Hoán đổi" : "Approved & Swapped",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    manager_rejected: {
      label: isVi ? "Manager từ chối" : "Manager Rejected",
      cls: "bg-rose-50 text-rose-800 border-rose-200",
    },
    cancelled: {
      label: isVi ? "Nhân viên tự hủy" : "Cancelled by Staff",
      cls: "bg-slate-100 text-slate-500 border-slate-200",
    },
  };
  return map[status] || {
    label: status,
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

function getFilterOptions(isVi) {
  return [
    { value: "peer_accepted", label: isVi ? "Chờ duyệt (Đồng nghiệp đã đồng ý)" : "Pending Approval (Peer Accepted)" },
    { value: "pending_peer", label: isVi ? "Chờ đồng nghiệp" : "Awaiting Peer" },
    { value: "manager_approved", label: isVi ? "Đã duyệt" : "Approved" },
    { value: "manager_rejected", label: isVi ? "Đã từ chối" : "Rejected" },
    { value: "", label: isVi ? "Tất cả" : "All" },
  ];
}

function formatDateTime(iso, isVi) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

function formatRange(startIso, endIso, isVi) {
  if (!startIso) return "—";
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  if (Number.isNaN(s.getTime())) return startIso;
  const startStr = formatDateTime(startIso, isVi);
  const endStr =
    e && !Number.isNaN(e.getTime())
      ? e.toLocaleTimeString(isVi ? "vi-VN" : "en-US", { hour: "2-digit", minute: "2-digit" })
      : "";
  return endStr ? `${startStr} – ${endStr}` : startStr;
}

export default function ManagerShiftSwapsTab({ facilityId, onApproved, onPendingCountChange }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const filterOptions = getFilterOptions(isVi);

  const [statusFilter, setStatusFilter] = useState("peer_accepted");
  const [swaps, setSwaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notesById, setNotesById] = useState({});
  const [decidingId, setDecidingId] = useState(null);

  const loadSwaps = useCallback(async () => {
    if (!facilityId) {
      setSwaps([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [filtered, readyToApprove] = await Promise.all([
        managerService.getFacilityShiftSwaps(facilityId, statusFilter || undefined),
        statusFilter === "peer_accepted"
          ? Promise.resolve(null)
          : managerService.getFacilityShiftSwaps(facilityId, "peer_accepted").catch(() => []),
      ]);
      setSwaps(filtered || []);
      const pendingCount =
        statusFilter === "peer_accepted"
          ? (filtered || []).length
          : (readyToApprove || []).length;
      onPendingCountChange?.(pendingCount);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách yêu cầu đổi ca 1-1.", "Unable to load 1-1 shift swap requests."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, statusFilter, onPendingCountChange, isVi]);

  useEffect(() => {
    loadSwaps();
  }, [loadSwaps]);

  async function handleDecide(swap, decision) {
    const note = (notesById[swap.id] || "").trim();
    if (decision === "rejected" && !note) {
      setError(tr("Vui lòng nhập ghi chú / lý do trước khi từ chối yêu cầu đổi ca.", "Please enter a note/reason before rejecting this shift swap request."));
      return;
    }

    setDecidingId(swap.id);
    setError("");
    setNotice("");
    try {
      await managerService.decideShiftSwap(swap.id, {
        decision,
        note: note || undefined,
      });
      setNotice(
        decision === "approved"
          ? tr(
              `Đã phê duyệt đổi ca #${swap.id} — lịch phân ca của 2 nhân viên đã được hoán đổi tự động!`,
              `Approved shift swap #${swap.id} — both staff schedules have been swapped automatically!`
            )
          : tr(`Đã từ chối yêu cầu đổi ca #${swap.id}.`, `Rejected shift swap request #${swap.id}.`)
      );
      setTimeout(() => setNotice(""), 4500);
      await loadSwaps();
      if (decision === "approved") {
        onApproved?.();
      }
    } catch (err) {
      setError(err?.message || tr("Không thể xử lý yêu cầu đổi ca.", "Unable to process shift swap request."));
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-[#dfe7f5] bg-white p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
            <ArrowLeftRight size={17} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {tr("Duyệt yêu cầu đổi ca ngang 1-1", "1-1 Shift Swap Approvals")}
            </h2>
            <p className="text-xs text-slate-500">
              {tr(
                "Quy trình 2 cấp: chỉ được duyệt sau khi đồng nghiệp đã chấp thuận. Khi duyệt, lịch 2 ca tự động hoán đổi.",
                "Two-step workflow: approvals require peer acceptance first. Once approved, both shifts swap automatically."
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadSwaps}
          disabled={loading}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin text-blue-600" : ""} />
          <span>{tr("Làm mới", "Refresh")}</span>
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterOptions.map((opt) => (
          <button
            key={opt.value || "all"}
            type="button"
            onClick={() => setStatusFilter(opt.value)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              statusFilter === opt.value
                ? "bg-slate-900 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
          <AlertTriangle size={15} className="text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">
          <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-blue-600" />
          {tr("Đang tải yêu cầu đổi ca...", "Loading shift swap requests...")}
        </div>
      ) : swaps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
          {tr("Không có yêu cầu đổi ca nào ở trạng thái này.", "No shift swap requests in this status.")}
        </div>
      ) : (
        <div className="space-y-3">
          {swaps.map((swap) => {
            const stKey = String(swap.status || "").toLowerCase();
            const meta = getStatusMeta(stKey, isVi);
            const canApprove = stKey === "peer_accepted";
            const canReject = stKey === "peer_accepted" || stKey === "pending_peer";

            return (
              <div
                key={swap.id}
                className={`rounded-xl border p-4 space-y-3 transition ${
                  canApprove
                    ? "border-blue-200 bg-blue-50/20 ring-1 ring-blue-100"
                    : "border-slate-200 bg-white"
                }`}
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">#{swap.id}</span>
                    <span className="text-xs text-slate-500">
                      {tr("Tạo lúc", "Created at")} {formatDateTime(swap.createdAt, isVi)}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {/* Swap Pair Visualization: [Staff A: Shift X] ⇄ [Staff B: Shift Y] */}
                <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] items-center">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-slate-400">{tr("Người gửi yêu cầu", "Requester")}</div>
                    <div className="mt-0.5 font-bold text-slate-900">
                      {swap.requesterEmployeeName}{" "}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({swap.requesterEmployeeCode || `#${swap.requesterEmployeeId}`})
                      </span>
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                      <span>{swap.requesterShiftName || tr(`Ca #${swap.requesterShiftId}`, `Shift #${swap.requesterShiftId}`)}</span>
                      <span className="font-mono text-[10px] text-blue-600">#{swap.requesterShiftId}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {formatRange(swap.requesterShiftStartsAt, swap.requesterShiftEndsAt, isVi)}
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-blue-600 border border-slate-200">
                      <ArrowLeftRight size={16} />
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-slate-400">{tr("Đồng nghiệp đổi ngang", "Swap Partner")}</div>
                    <div className="mt-0.5 font-bold text-slate-900">
                      {swap.targetEmployeeName}{" "}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({swap.targetEmployeeCode || `#${swap.targetEmployeeId}`})
                      </span>
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <span>{swap.targetShiftName || tr(`Ca #${swap.targetShiftId}`, `Shift #${swap.targetShiftId}`)}</span>
                      <span className="font-mono text-[10px] text-emerald-600">#{swap.targetShiftId}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {formatRange(swap.targetShiftStartsAt, swap.targetShiftEndsAt, isVi)}
                    </div>
                  </div>
                </div>

                {/* Notes / Reasons */}
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-slate-700">
                    <strong className="text-slate-900">{tr("Lý do xin đổi:", "Swap Reason:")}</strong> {swap.reason || "—"}
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-slate-700">
                    <strong className="text-slate-900">{tr("Phản hồi đồng nghiệp:", "Peer Response:")}</strong>{" "}
                    {swap.peerRespondedAt
                      ? `${swap.peerResponseNote || tr("Đã xác nhận", "Confirmed")} (${formatDateTime(swap.peerRespondedAt, isVi)})`
                      : tr("Chưa phản hồi", "No response yet")}
                  </div>
                </div>

                {swap.managerDecisionNote && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs text-slate-700">
                    <strong className="text-slate-900">
                      {tr("Ghi chú Manager", "Manager Note")} ({swap.managerReviewedByName || tr("Quản lý", "Manager")}):
                    </strong>{" "}
                    {swap.managerDecisionNote}
                  </div>
                )}

                {/* Decision Bar */}
                {(canApprove || canReject) && (
                  <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3">
                    <input
                      type="text"
                      value={notesById[swap.id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [swap.id]: e.target.value }))
                      }
                      placeholder={
                        canApprove
                          ? tr("Ghi chú duyệt / lý do từ chối...", "Approval note / rejection reason...")
                          : tr("Nhập lý do nếu muốn từ chối sớm...", "Enter reason for early rejection...")
                      }
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                    />

                    {canApprove ? (
                      <button
                        type="button"
                        disabled={decidingId === swap.id}
                        onClick={() => handleDecide(swap, "approved")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          {decidingId === swap.id
                            ? tr("Đang xử lý...", "Processing...")
                            : tr("Duyệt & Hoán đổi ca", "Approve & Swap")}
                        </span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800">
                        <Clock size={13} /> {tr("Đang chờ đồng nghiệp xác nhận", "Awaiting peer confirmation")}
                      </span>
                    )}

                    {canReject && (
                      <button
                        type="button"
                        disabled={decidingId === swap.id}
                        onClick={() => handleDecide(swap, "rejected")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        <span>{tr("Từ chối", "Reject")}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
