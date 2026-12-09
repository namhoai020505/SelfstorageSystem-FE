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
import compensationClaimService from "../api/compensationClaimService";
import adminFacilityService from "../api/adminFacilityService";
import CompensationClaimDetailView, {
  CLAIM_STATUS_META,
  OFFSET_CONSENT_META,
  formatClaimDateTime,
  formatMoneyOrEmpty,
} from "../components/CompensationClaimDetailView";

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "submitted", label: "Mới gửi" },
  { value: "evidence_gathering", label: "Thu thập chứng cứ" },
  { value: "under_assessment", label: "Đang đánh giá" },
  { value: "awaiting_final_approval", label: "Chờ Operations duyệt cuối" },
  { value: "approved", label: "Đã duyệt cuối" },
  { value: "partially_settled", label: "Chi một phần" },
  { value: "settled", label: "Đã quyết toán" },
  { value: "rejected", label: "Từ chối" },
  { value: "withdrawn", label: "Khách rút đơn" },
];

/**
 * System Administrator strictly READ-ONLY audit view for Compensation Claims.
 * Zero mutation buttons — all write actions return 403 for SystemAdministrator.
 */
export default function AdminCompensationAudit() {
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
      setError(err?.message || "Không thể tải danh sách kiểm toán hồ sơ bồi thường.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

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
      setDetailError(err?.message || "Không thể tải chi tiết kiểm toán hồ sơ.");
    } finally {
      setDetailLoading(false);
    }
  }

  const items = data?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Kiểm toán Hồ sơ Bồi thường (Compensation Audit)</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 border border-purple-200">
              <Lock size={11} /> CHỈ ĐỌC (READ-ONLY)
            </span>
          </div>
          <p className="reference-muted mt-0.5">
            Tra cứu toàn bộ hồ sơ bồi thường, 4 khoản tiền tách bạch, chứng từ và lịch sử Audit Trail UTF-8 phục vụ kiểm toán hệ thống.
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            type="button"
            onClick={loadClaims}
            disabled={loading}
            className="reference-refresh"
            title="Làm mới"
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
            <option value="">Tất cả cơ sở</option>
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
            {STATUS_OPTIONS.map((opt) => (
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
            <option value="">Tất cả trạng thái cấn trừ</option>
            <option value="none">Không đề xuất cấn trừ</option>
            <option value="pending_customer_consent">Chờ khách đồng thuận</option>
            <option value="consented">Khách đã đồng ý</option>
            <option value="declined">Khách từ chối</option>
          </select>
        </div>
      </section>

      {/* Read-Only Audit Table */}
      <section className="reference-card reference-table-card">
        <div className="reference-card-heading">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-purple-600" />
            <h2>Danh mục Hồ sơ Bồi thường (Toàn hệ thống — Read-Only)</h2>
          </div>
          {data && <span className="reference-pill">{data.totalCount} hồ sơ</span>}
        </div>

        <div className="reference-table-scroll">
          <table className="reference-table">
            <thead>
              <tr>
                <th>Mã hồ sơ</th>
                <th>Cơ sở &amp; Khách hàng</th>
                <th>Tiêu đề</th>
                <th>1. Yêu cầu</th>
                <th>2. Đánh giá</th>
                <th>3. Cấn trừ</th>
                <th>4. Chi thực tế</th>
                <th>Trạng thái</th>
                <th className="text-right pr-6">Audit</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-slate-400">
                    Đang tải dữ liệu kiểm toán...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-slate-400">
                    Chưa có hồ sơ bồi thường nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                items.map((claim) => {
                  const st = CLAIM_STATUS_META[claim.status] || {
                    label: claim.status,
                    cls: "bg-slate-100 text-slate-700 border-slate-200",
                  };
                  const oc = OFFSET_CONSENT_META[claim.offsetConsentStatus] || {
                    label: claim.offsetConsentStatus || "none",
                    cls: "bg-slate-100 text-slate-600 border-slate-200",
                  };
                  return (
                    <tr key={claim.id}>
                      <td>
                        <div className="font-mono text-xs font-bold text-slate-900">{claim.claimNo}</div>
                        <div className="text-[10px] text-slate-400">{formatClaimDateTime(claim.createdAt)}</div>
                      </td>
                      <td className="text-xs">
                        <div className="font-semibold text-slate-900">
                          {claim.facilityName || `Facility #${claim.facilityId}`}
                        </div>
                        <div className="text-slate-500">{claim.customerName || `#${claim.customerId}`}</div>
                      </td>
                      <td className="text-xs max-w-[200px] truncate font-medium text-slate-800" title={claim.title}>
                        {claim.title}
                      </td>
                      <td className="text-xs font-semibold text-slate-800">
                        {formatMoneyOrEmpty(claim.requestedAmount)}
                      </td>
                      <td className="text-xs font-semibold text-indigo-700">
                        {formatMoneyOrEmpty(claim.assessedAmount)}
                      </td>
                      <td className="text-xs">
                        <div className="font-semibold text-amber-800">
                          {formatMoneyOrEmpty(claim.offsetAmount ?? claim.offsetProposedAmount ?? 0)}
                        </div>
                        <span className={`inline-block mt-0.5 rounded-full border px-1.5 py-0.2 text-[9px] font-bold ${oc.cls}`}>
                          {oc.label}
                        </span>
                      </td>
                      <td className="text-xs font-semibold text-emerald-700">
                        {formatMoneyOrEmpty(claim.cashPayoutAmount)}
                      </td>
                      <td>
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="text-right pr-6">
                        <button
                          type="button"
                          onClick={() => openDetail(claim.id)}
                          className="reference-button-secondary !py-1 !px-2.5 !text-[11px]"
                        >
                          <Eye size={13} /> Xem Audit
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
          <div className="reference-pagination">
            <span>
              Trang {data.pageNumber} / {data.totalPages} ({data.totalCount} hồ sơ)
            </span>
            <div className="reference-pagination-buttons">
              <button
                type="button"
                disabled={filters.pageNumber <= 1}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber - 1 })}
                className="reference-button-secondary !py-1 !px-2.5 text-xs"
              >
                <ChevronLeft size={14} /> Trước
              </button>
              <button
                type="button"
                disabled={filters.pageNumber >= data.totalPages}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber + 1 })}
                className="reference-button-secondary !py-1 !px-2.5 text-xs"
              >
                Sau <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Strictly Read-Only Detail & Audit Trail Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-slate-900">
                  Chi tiết Kiểm toán Hồ sơ Bồi thường
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 text-[10px] font-bold text-purple-700 border border-purple-200">
                  <Lock size={10} /> READ-ONLY
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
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
                <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-purple-600" />
                Đang tải chi tiết kiểm toán...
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
