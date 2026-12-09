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

const STATUS_META = {
  pending_peer: {
    label: "Chờ đồng nghiệp xác nhận",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  peer_accepted: {
    label: "Chờ Manager duyệt",
    cls: "bg-blue-50 text-blue-800 border-blue-200",
  },
  peer_rejected: {
    label: "Đồng nghiệp từ chối",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
  manager_approved: {
    label: "Đã duyệt & Hoán đổi",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  manager_rejected: {
    label: "Manager từ chối",
    cls: "bg-rose-50 text-rose-800 border-rose-200",
  },
  cancelled: {
    label: "Nhân viên tự hủy",
    cls: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

const FILTER_OPTIONS = [
  { value: "peer_accepted", label: "Chờ duyệt (Peer đã đồng ý)" },
  { value: "pending_peer", label: "Chờ đồng nghiệp" },
  { value: "manager_approved", label: "Đã duyệt" },
  { value: "manager_rejected", label: "Đã từ chối" },
  { value: "", label: "Tất cả" },
];

const fmtDt = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});

function formatRange(startIso, endIso) {
  if (!startIso) return "—";
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  if (Number.isNaN(s.getTime())) return startIso;
  const startStr = fmtDt.format(s);
  const endStr =
    e && !Number.isNaN(e.getTime())
      ? e.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
      : "";
  return endStr ? `${startStr} – ${endStr}` : startStr;
}

export default function ManagerShiftSwapsTab({ facilityId, onApproved, onPendingCountChange }) {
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
      setError(err?.message || "Không thể tải danh sách yêu cầu đổi ca 1-1.");
    } finally {
      setLoading(false);
    }
  }, [facilityId, statusFilter, onPendingCountChange]);

  useEffect(() => {
    loadSwaps();
  }, [loadSwaps]);

  async function handleDecide(swap, decision) {
    const note = (notesById[swap.id] || "").trim();
    if (decision === "rejected" && !note) {
      setError("Vui lòng nhập ghi chú / lý do trước khi từ chối yêu cầu đổi ca.");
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
          ? `Đã phê duyệt đổi ca #${swap.id} — lịch phân ca của 2 nhân viên đã được hoán đổi tự động!`
          : `Đã từ chối yêu cầu đổi ca #${swap.id}.`
      );
      setTimeout(() => setNotice(""), 4500);
      await loadSwaps();
      if (decision === "approved") {
        onApproved?.();
      }
    } catch (err) {
      setError(err?.message || "Không thể xử lý yêu cầu đổi ca.");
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
              Duyệt yêu cầu đổi ca ngang 1-1 (Shift Swap Approvals)
            </h2>
            <p className="text-xs text-slate-500">
              Quy trình 2 cấp: chỉ được duyệt sau khi đồng nghiệp đã chấp thuận (`peer_accepted`). Khi duyệt, lịch 2 ca tự động hoán đổi.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadSwaps}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin text-blue-600" : ""} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value || "all"}
            type="button"
            onClick={() => setStatusFilter(opt.value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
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
          Đang tải yêu cầu đổi ca...
        </div>
      ) : swaps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
          Không có yêu cầu đổi ca nào ở trạng thái này.
        </div>
      ) : (
        <div className="space-y-3">
          {swaps.map((swap) => {
            const stKey = String(swap.status || "").toLowerCase();
            const meta = STATUS_META[stKey] || {
              label: swap.status,
              cls: "bg-slate-100 text-slate-700 border-slate-200",
            };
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
                      Tạo lúc {swap.createdAt ? fmtDt.format(new Date(swap.createdAt)) : "—"}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {/* Swap Pair Visualization: [Staff A: Ca X] ⇄ [Staff B: Ca Y] */}
                <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] items-center">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Người gửi yêu cầu</div>
                    <div className="mt-0.5 font-bold text-slate-900">
                      {swap.requesterEmployeeName}{" "}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({swap.requesterEmployeeCode || `#${swap.requesterEmployeeId}`})
                      </span>
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                      <span>{swap.requesterShiftName || `Ca #${swap.requesterShiftId}`}</span>
                      <span className="font-mono text-[10px] text-blue-600">#{swap.requesterShiftId}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {formatRange(swap.requesterShiftStartsAt, swap.requesterShiftEndsAt)}
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-blue-600 border border-slate-200">
                      <ArrowLeftRight size={16} />
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Đồng nghiệp đổi ngang</div>
                    <div className="mt-0.5 font-bold text-slate-900">
                      {swap.targetEmployeeName}{" "}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({swap.targetEmployeeCode || `#${swap.targetEmployeeId}`})
                      </span>
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <span>{swap.targetShiftName || `Ca #${swap.targetShiftId}`}</span>
                      <span className="font-mono text-[10px] text-emerald-600">#{swap.targetShiftId}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {formatRange(swap.targetShiftStartsAt, swap.targetShiftEndsAt)}
                    </div>
                  </div>
                </div>

                {/* Notes / Reasons */}
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-slate-700">
                    <strong className="text-slate-900">Lý do xin đổi:</strong> {swap.reason || "—"}
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-slate-700">
                    <strong className="text-slate-900">Phản hồi đồng nghiệp:</strong>{" "}
                    {swap.peerRespondedAt
                      ? `${swap.peerResponseNote || "Đã xác nhận"} (${fmtDt.format(new Date(swap.peerRespondedAt))})`
                      : "Chưa phản hồi"}
                  </div>
                </div>

                {swap.managerDecisionNote && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs text-slate-700">
                    <strong className="text-slate-900">
                      Ghi chú Manager ({swap.managerReviewedByName || "Manager"}):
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
                          ? "Ghi chú duyệt / lý do từ chối..."
                          : "Nhập lý do nếu muốn từ chối sớm..."
                      }
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                    />

                    {canApprove ? (
                      <button
                        type="button"
                        disabled={decidingId === swap.id}
                        onClick={() => handleDecide(swap, "approved")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} />
                        <span>{decidingId === swap.id ? "Đang xử lý..." : "Duyệt & Hoán đổi ca"}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800">
                        <Clock size={13} /> Đang chờ đồng nghiệp xác nhận
                      </span>
                    )}

                    {canReject && (
                      <button
                        type="button"
                        disabled={decidingId === swap.id}
                        onClick={() => handleDecide(swap, "rejected")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        <span>Từ chối</span>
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
