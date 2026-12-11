import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { formatStatusToEnglish, formatVnd } from "../lib/utils";
import { DECISION_STATUS } from "../constants/managerConstants";

function formatDateTime(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(isVi ? "vi-VN" : "en-US");
}

function getProposalStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  if (s === "pending") return isVi ? "Chờ duyệt" : "Pending";
  if (s === "approved") return isVi ? "Đã duyệt" : "Approved";
  if (s === "rejected") return isVi ? "Đã từ chối" : "Rejected";
  return formatStatusToEnglish(status);
}

const STATUS_BADGE = {
  [DECISION_STATUS.PENDING]: "bg-amber-50 text-amber-700 border border-amber-200",
  [DECISION_STATUS.APPROVED]: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  [DECISION_STATUS.REJECTED]: "bg-rose-50 text-rose-700 border border-rose-200",
};

function ManagerChargeProposals() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [decidingId, setDecidingId] = useState(null);
  const [reasonDrafts, setReasonDrafts] = useState({});

  async function load() {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setProposals(await managerService.getChargeProposals(facilityId));
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách đề xuất phụ phí.", "Failed to load ancillary charge proposals."));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!facilityLoading && !facilityId) { setLoading(false); } else if (facilityId) { load(); }
  }, [facilityId, facilityLoading]);

  async function decide(id, decision) {
    setDecidingId(id);
    setError("");
    try {
      const result = await managerService.decideChargeProposal(id, { decision, reason: reasonDrafts[id] || undefined });
      setNotice(
        decision === DECISION_STATUS.APPROVED
          ? tr(
              `Đã phê duyệt đề xuất phụ phí${result?.generatedInvoiceNo ? ` — đã tạo hóa đơn ${result.generatedInvoiceNo}` : ""}.`,
              `Charge proposal approved${result?.generatedInvoiceNo ? ` — invoice ${result.generatedInvoiceNo} created` : ""}.`
            )
          : tr("Đã từ chối đề xuất phụ phí.", "Charge proposal rejected.")
      );
      await load();
    } catch (err) {
      setError(err?.message || tr("Không thể xử lý đề xuất phụ phí.", "Failed to process charge proposal."));
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900">{t("manager.charge_proposals", tr("Đề xuất phụ phí từ nhân viên", "Staff Charge Proposals"))}</h1>
        <p className="text-xs text-slate-500"></p>
      </div>

      {notice && (
        <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {loading ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
            {t("common.loading", tr("Đang tải...", "Loading..."))}
          </div>
        ) : proposals.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
            {t("common.no_data", tr("Không có dữ liệu", "No data available"))}
          </div>
        ) : (
          proposals.map((proposal) => {
            const isPending = proposal.status === DECISION_STATUS.PENDING;
            return (
              <div key={proposal.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    {proposal.customerName}{" "}
                    {proposal.agreementNo && (
                      <span className="font-normal text-slate-400">
                        • {tr("Hợp đồng", "Agreement")} #{proposal.agreementNo}
                      </span>
                    )}
                  </div>
                  <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-medium ${STATUS_BADGE[proposal.status] || "bg-slate-50 text-slate-600 border border-slate-200"}`}>
                    {getProposalStatusLabel(proposal.status, isVi)}
                  </span>
                </div>

                <div className="mt-2 text-xs text-slate-700">{proposal.description}</div>

                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                  <span>{tr("Ticket:", "Ticket:")} <span className="font-medium text-slate-600">{proposal.ticketTitle}</span></span>
                  <span>{tr("Đề xuất bởi:", "Proposed by:")} <span className="font-medium text-slate-600">{proposal.proposedByStaffName}</span></span>
                  <span>{formatDateTime(proposal.createdAt, isVi)}</span>
                </div>

                <div className="mt-2 text-sm font-bold text-blue-600">{formatVnd(proposal.amount)}</div>

                {isPending && (
                  <div className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-slate-100 pt-3">
                    <label className="flex flex-1 min-w-[200px] flex-col gap-1 text-[11px] font-medium text-slate-600">
                      {t("common.notes", tr("Ghi chú phê duyệt", "Approval Notes"))}
                      <input
                        placeholder={t("common.notes_placeholder", tr("Ghi chú quyết định...", "Decision notes..."))}
                        value={reasonDrafts[proposal.id] || ""}
                        onChange={(e) => setReasonDrafts((prev) => ({ ...prev, [proposal.id]: e.target.value }))}
                        className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={decidingId === proposal.id}
                        onClick={() => decide(proposal.id, DECISION_STATUS.APPROVED)}
                        className="whitespace-nowrap rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 transition disabled:opacity-50"
                      >
                        {t("tickets.approve_charge", tr("Duyệt & Xuất hóa đơn", "Approve & Invoice"))}
                      </button>
                      <button
                        type="button"
                        disabled={decidingId === proposal.id}
                        onClick={() => decide(proposal.id, DECISION_STATUS.REJECTED)}
                        className="whitespace-nowrap rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 transition disabled:opacity-50"
                      >
                        {tr("Từ chối", "Reject")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default ManagerChargeProposals;
