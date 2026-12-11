import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  RefreshCw,
  Scale,
  X,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import compensationClaimService from "../api/compensationClaimService";
import adminFacilityService from "../api/adminFacilityService";
import CompensationClaimDetailView, {
  CLAIM_STATUS_META,
  OFFSET_CONSENT_META,
} from "../components/CompensationClaimDetailView";

/**
 * System Administrator strictly READ-ONLY audit view for Compensation Claims.
 * Zero mutation buttons — all write actions return 403 for SystemAdministrator.
 * Strictly displays the 4 separate financial figures (never auto-computes or auto-caps — G3-POLICY-01).
 */
export default function AdminCompensationAudit() {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const formatDateTime = (val) => {
    if (!val) return "—";
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime())
      ? String(val)
      : formatDate(parsed, { dateStyle: "short", timeStyle: "short" });
  };

  // Displays exact backend figure without computing or capping (G3-POLICY-01)
  const formatAmountOrEmpty = (val) => {
    if (val == null || val === "") return tr("Chưa nhập", "Not entered");
    return formatCurrency(val);
  };

  const statusOptions = [
    { value: "", label: tr("Tất cả trạng thái", "All Statuses") },
    { value: "submitted", label: tr("Mới gửi", "Submitted") },
    { value: "evidence_gathering", label: tr("Thu thập chứng cứ", "Evidence Gathering") },
    { value: "under_assessment", label: tr("Đang đánh giá", "Under Assessment") },
    { value: "awaiting_final_approval", label: tr("Chờ duyệt cuối", "Awaiting Final Approval") },
    { value: "approved", label: tr("Đã duyệt cuối", "Approved") },
    { value: "partially_settled", label: tr("Chi một phần", "Partially Settled") },
    { value: "settled", label: tr("Đã quyết toán", "Settled") },
    { value: "rejected", label: tr("Từ chối", "Rejected") },
    { value: "withdrawn", label: tr("Khách rút đơn", "Withdrawn") },
  ];

  const getClaimStatusMeta = (status) => {
    const baseCls =
      CLAIM_STATUS_META[status]?.cls || "bg-slate-100 text-slate-700 border-slate-200";
    const labels = {
      submitted: tr("Mới gửi", "Submitted"),
      evidence_gathering: tr("Thu thập chứng cứ", "Evidence Gathering"),
      under_assessment: tr("Đang đánh giá", "Under Assessment"),
      awaiting_final_approval: tr("Chờ duyệt cuối", "Awaiting Final Approval"),
      escalated: tr("Chuyển cấp xử lý", "Escalated"),
      approved: tr("Đã duyệt cuối", "Approved"),
      rejected: tr("Từ chối", "Rejected"),
      partially_settled: tr("Đã chi một phần", "Partially Settled"),
      settled: tr("Đã quyết toán", "Settled"),
      withdrawn: tr("Khách rút đơn", "Withdrawn"),
    };
    return {
      label: labels[status] || status || "—",
      cls: baseCls,
    };
  };

  const getOffsetConsentMeta = (status) => {
    const key = status || "none";
    const baseCls =
      OFFSET_CONSENT_META[key]?.cls || "bg-slate-100 text-slate-600 border-slate-200";
    const labels = {
      none: tr("Không đề xuất cấn trừ", "No Offset Proposed"),
      pending_customer_consent: tr("Chờ khách đồng thuận", "Awaiting Consent"),
      consented: tr("Khách đã đồng ý", "Consented"),
      declined: tr("Khách từ chối", "Declined"),
    };
    return {
      label: labels[key] || key,
      cls: baseCls,
    };
  };

  const [facilities, setFacilities] = useState([]);
  const [filters, setFilters] = useState({
    facilityId: "",
    status: "",
    offsetConsentStatus: "",
    pageNumber: 1,
    pageSize: 20,
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    adminFacilityService.getFacilities({ PageSize: 100 }).then(
      (res) => setFacilities(res?.items || []),
      () => setFacilities([])
    );
  }, []);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getAdminClaimsAudit(filters);
      setData(res);
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Không thể tải danh sách kiểm toán hồ sơ bồi thường.",
            "Failed to load compensation claim audit list."
          )
      );
    } finally {
      setLoading(false);
    }
  }, [filters, isVi]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  async function openDetail(claimId) {
    setSelectedId(claimId);
    setDetail(null);
    setAuditTrail([]);
    setDetailLoading(true);
    setDetailError("");
    try {
      const [det, aud] = await Promise.all([
        compensationClaimService.getAdminClaimDetailAudit(claimId),
        compensationClaimService.getAdminClaimAuditTrail(claimId).catch(() => []),
      ]);
      setDetail(det);
      setAuditTrail(aud);
    } catch (err) {
      setDetailError(
        err?.message ||
          tr(
            "Không thể tải chi tiết kiểm toán hồ sơ.",
            "Failed to load claim audit details."
          )
      );
    } finally {
      setDetailLoading(false);
    }
  }

  const items = data?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1>{tr("Kiểm toán Hồ sơ Bồi thường", "Compensation Claim Audit")}</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 dark:bg-purple-950/50 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 whitespace-nowrap">
              <Lock size={11} /> {tr("CHỈ ĐỌC", "READ-ONLY")}
            </span>
          </div>
          <p className="reference-muted mt-0.5">
            {tr(
              "Tra cứu toàn bộ hồ sơ bồi thường, 4 khoản tiền tách bạch, chứng từ và lịch sử kiểm toán phục vụ đối soát hệ thống.",
              "Review all compensation claims, 4 separate financial figures, supporting documents, and full audit trails for system auditing."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadClaims}
            disabled={loading}
            className="reference-refresh"
            aria-label={tr("Làm mới", "Refresh")}
            title={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="reference-error">
          <AlertTriangle size={18} className="shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Filter Bar */}
      <section className="reference-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filters.facilityId}
            onChange={(e) => setFilters({ ...filters, facilityId: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto text-xs"
          >
            <option value="">{tr("Tất cả cơ sở", "All Facilities")}</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} — {f.name}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto text-xs"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={filters.offsetConsentStatus}
            onChange={(e) =>
              setFilters({ ...filters, offsetConsentStatus: e.target.value, pageNumber: 1 })
            }
            className="reference-select !w-auto text-xs"
          >
            <option value="">{tr("Tất cả trạng thái cấn trừ", "All Offset Consent Statuses")}</option>
            <option value="none">{tr("Không đề xuất cấn trừ", "No Offset Proposed")}</option>
            <option value="pending_customer_consent">
              {tr("Chờ khách đồng thuận", "Awaiting Customer Consent")}
            </option>
            <option value="consented">{tr("Khách đã đồng ý", "Customer Consented")}</option>
            <option value="declined">{tr("Khách từ chối", "Customer Declined")}</option>
          </select>
        </div>
      </section>

      {/* Read-Only Audit Table */}
      <section className="reference-card reference-table-card">
        <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-purple-600 dark:text-purple-400 shrink-0" />
            <h2>
              {tr(
                "Danh mục Hồ sơ Bồi thường (Toàn hệ thống — Chỉ đọc)",
                "Compensation Claims Directory (System-wide — Read-Only)"
              )}
            </h2>
          </div>
          {data && (
            <span className="reference-pill whitespace-nowrap">
              {tr(`${data.totalCount} hồ sơ`, `${data.totalCount} claims`)}
            </span>
          )}
        </div>

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table">
            <thead>
              <tr>
                <th scope="col" className="whitespace-nowrap">{tr("Mã hồ sơ", "Claim No.")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Cơ sở & Khách hàng", "Facility & Customer")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Tiêu đề", "Title")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("1. Yêu cầu", "1. Requested")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("2. Đánh giá", "2. Assessed")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("3. Cấn trừ", "3. Offset")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("4. Chi thực tế", "4. Cash Payout")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th scope="col" className="text-right pr-6 whitespace-nowrap">{tr("Kiểm toán", "Audit")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-slate-400">
                    {tr("Đang tải dữ liệu kiểm toán...", "Loading audit data...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-slate-400">
                    {tr(
                      "Chưa có hồ sơ bồi thường nào khớp bộ lọc.",
                      "No compensation claims match the selected filters."
                    )}
                  </td>
                </tr>
              ) : (
                items.map((claim) => {
                  const st = getClaimStatusMeta(claim.status);
                  const oc = getOffsetConsentMeta(claim.offsetConsentStatus);
                  return (
                    <tr key={claim.id}>
                      <td className="whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                          {claim.claimNo}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                          {formatDateTime(claim.createdAt)}
                        </div>
                      </td>
                      <td className="text-xs">
                        <div className="font-semibold text-slate-900 dark:text-zinc-100">
                          {claim.facilityName || tr(`Cơ sở #${claim.facilityId}`, `Facility #${claim.facilityId}`)}
                        </div>
                        <div className="text-slate-500 dark:text-zinc-400">
                          {claim.customerName || `#${claim.customerId}`}
                        </div>
                      </td>
                      <td
                        className="text-xs max-w-[200px] truncate font-medium text-slate-800 dark:text-zinc-200"
                        title={claim.title}
                      >
                        {claim.title}
                      </td>
                      <td className="text-xs font-semibold text-slate-800 dark:text-zinc-200 whitespace-nowrap">
                        {formatAmountOrEmpty(claim.requestedAmount)}
                      </td>
                      <td className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                        {formatAmountOrEmpty(claim.assessedAmount)}
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        <div className="font-semibold text-amber-800 dark:text-amber-300">
                          {formatAmountOrEmpty(claim.offsetAmount ?? claim.offsetProposedAmount ?? 0)}
                        </div>
                        <span
                          className={`inline-block mt-0.5 rounded-full border px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap ${oc.cls}`}
                        >
                          {oc.label}
                        </span>
                      </td>
                      <td className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        {formatAmountOrEmpty(claim.cashPayoutAmount)}
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="text-right pr-6 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openDetail(claim.id)}
                          className="reference-button-secondary !py-1 !px-2.5 !text-[11px] whitespace-nowrap"
                        >
                          <Eye size={13} /> {tr("Xem kiểm toán", "View Audit")}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {data && data.totalPages > 1 && (
          <div className="reference-pagination flex flex-wrap items-center justify-between gap-3">
            <span>
              {tr(
                `Trang ${data.pageNumber} / ${data.totalPages} (${data.totalCount} hồ sơ)`,
                `Page ${data.pageNumber} / ${data.totalPages} (${data.totalCount} claims)`
              )}
            </span>
            <div className="reference-pagination-buttons">
              <button
                type="button"
                disabled={filters.pageNumber <= 1}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber - 1 })}
                className="reference-button-secondary !py-1 !px-2.5 text-xs whitespace-nowrap"
              >
                <ChevronLeft size={14} /> {tr("Trước", "Previous")}
              </button>
              <button
                type="button"
                disabled={filters.pageNumber >= data.totalPages}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber + 1 })}
                className="reference-button-secondary !py-1 !px-2.5 text-xs whitespace-nowrap"
              >
                {tr("Sau", "Next")} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Strictly Read-Only Detail & Audit Trail Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                  {tr("Chi tiết Kiểm toán Hồ sơ Bồi thường", "Compensation Claim Audit Details")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 dark:bg-purple-950/50 px-2.5 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 whitespace-nowrap">
                  <Lock size={10} /> {tr("CHỈ ĐỌC", "READ-ONLY")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {detailError && (
              <div role="alert" className="reference-error">
                <AlertTriangle size={18} className="shrink-0" />
                <p>{detailError}</p>
              </div>
            )}

            {detailLoading ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-purple-600 dark:text-purple-400" />
                {tr("Đang tải chi tiết kiểm toán...", "Loading audit details...")}
              </div>
            ) : (
              <CompensationClaimDetailView detail={detail} auditTrail={auditTrail} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
