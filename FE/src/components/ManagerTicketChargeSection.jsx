import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import managerTicketService from "../api/managerTicketService";
import managerService from "../api/managerCoreService";

function formatCurrency(val, isVi = true) {
  if (val == null || isNaN(val)) return "0 ₫";
  return `${Number(val).toLocaleString(isVi ? "vi-VN" : "en-US")} ₫`;
}

function formatDate(isoStr, isVi = true) {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    return d.toLocaleString(isVi ? "vi-VN" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return isoStr;
  }
}

export default function ManagerTicketChargeSection({
  ticketId, isClosedOrResolved = false }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [decidingId, setDecidingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadProposals = async () => {
    if (!ticketId) return;
    try {
      const list = await managerTicketService.getTicketChargeProposals(ticketId);
      setProposals(Array.isArray(list) ? list : []);
    } catch (err) {
      console.warn("Failed to load charge proposals for ticket:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProposals();
  }, [ticketId]);

  async function handleDecide(proposalId, decision) {
    setError("");
    setNotice("");
    setDecidingId(proposalId);
    try {
      await managerService.decideChargeProposal(proposalId, {
        decision,
        reason:
          decision === "approved"
            ? tr("Manager phê duyệt thu phụ phí theo đề xuất của Staff", "Manager approved staff charge proposal")
            : tr("Manager từ chối đề xuất phụ phí", "Manager rejected charge proposal"),
      });
      setNotice(
        decision === "approved"
          ? tr("Đã duyệt đề xuất phụ phí thành công.", "Charge proposal approved successfully.")
          : tr("Đã từ chối đề xuất phụ phí.", "Charge proposal rejected.")
      );
      setTimeout(() => setNotice(""), 4000);
      await loadProposals();
    } catch (err) {
      setError(err?.message || tr("Không thể thực hiện phê duyệt phụ phí. Vui lòng thử lại.", "Unable to process charge proposal. Please try again."));
    } finally {
      setDecidingId(null);
    }
  }

  if (loading) {
    return (
      <div className="py-2 text-slate-400 text-xs italic text-center">
        {t("common.loading", tr("Đang tải thông tin phụ phí đề xuất...", "Loading charge proposals..."))}
      </div>
    );
  }

  if (proposals.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[17px] text-slate-400">payments</span>
          <span>
            {tr("Phụ phí phát sinh:", "Additional Charges:")}{" "}
            <strong>{t("tickets.no_charge_proposals", tr("Không có đề xuất phụ phí", "No charge proposals"))}</strong>
          </span>
        </div>
        <Link
          to="/manager-charge-proposals"
          className="whitespace-nowrap text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 hover:underline"
        >
          {tr("Trang duyệt phụ phí cơ sở →", "Facility Charge Proposals →")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-1.5">
        <span className="font-bold text-slate-800 flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[17px] text-amber-600">receipt_long</span>
          <span>
            {tr(
              `Đề xuất thu phụ phí hư hại / bồi thường (${proposals.length})`,
              `Damage / Compensation Charge Proposals (${proposals.length})`
            )}
          </span>
        </span>
        <Link
          to="/manager-charge-proposals"
          className="whitespace-nowrap text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 hover:underline"
        >
          {tr("Mở trang quản lý phụ phí →", "Open Charge Proposals →")}
        </Link>
      </div>

      {notice && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-[11px] font-bold text-emerald-800">
          ✓ {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-2 text-[11px] font-bold text-rose-800">
          ✕ {error}
        </div>
      )}

      <div className="space-y-2">
        {proposals.map((item) => {
          const status = (item.status || "pending").toLowerCase();
          const isPending = status === "pending";
          const isApproved = status === "approved";
          const isRejected = status === "rejected";

          return (
            <div
              key={item.id}
              className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-3 text-xs space-y-2 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-amber-900">
                    {formatCurrency(item.amount, isVi)}
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                      isApproved
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : isRejected
                        ? "bg-rose-100 text-rose-800 border border-rose-200"
                        : "bg-amber-100 text-amber-900 border border-amber-300"
                    }`}
                  >
                    {isApproved
                      ? tr("Đã duyệt", "Approved")
                      : isRejected
                      ? tr("Từ chối", "Rejected")
                      : tr("Chờ Manager duyệt", "Pending Manager Review")}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500">
                  {formatDate(item.createdAt, isVi)}
                </span>
              </div>

              <div className="text-slate-800 leading-relaxed bg-white/70 p-2 rounded-lg border border-amber-100">
                <p className="font-semibold text-slate-900">
                  {item.description || item.reason || tr("Đề xuất thu phụ phí hư hại", "Damage charge proposal")}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-100 pt-1">
                  <span>
                    {tr("Đề xuất bởi:", "Proposed by:")}{" "}
                    <strong>{item.proposedByStaffName || item.proposedBy || tr("Nhân viên vận hành", "Operations Staff")}</strong>
                  </span>
                  {item.decision && (
                    <span className="italic">
                      {tr("Quyết định:", "Decision:")}{" "}
                      {item.decision === "approved" ? tr("Đã duyệt", "Approved") : tr("Đã từ chối", "Rejected")} ({formatDate(item.decidedAt, isVi)})
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons for Pending Proposals */}
              {isPending && !isClosedOrResolved && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={decidingId === item.id}
                    onClick={() => handleDecide(item.id, "approved")}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">check</span>
                    <span>{decidingId === item.id ? tr("Đang xử lý...", "Processing...") : tr("Duyệt phụ phí", "Approve Charge")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={decidingId === item.id}
                    onClick={() => handleDecide(item.id, "rejected")}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-300 bg-white hover:bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">close</span>
                    <span>{tr("Từ chối", "Reject")}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
