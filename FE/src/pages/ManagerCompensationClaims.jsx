import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Paperclip,
  RefreshCw,
  Save,
  Scale,
  Send,
  Upload,
  X,
} from "lucide-react";
import compensationClaimService from "../api/compensationClaimService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import CompensationClaimDetailView, {
  CLAIM_STATUS_META,
  LIABILITY_LABELS,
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
  { value: "partially_settled", label: "Chi trả một phần" },
  { value: "settled", label: "Đã quyết toán" },
  { value: "rejected", label: "Từ chối" },
  { value: "withdrawn", label: "Khách rút đơn" },
];

const EVIDENCE_DOC_TYPES = [
  { value: "inspection_record", label: "Biên bản kiểm tra (inspection_record)" },
  { value: "incident_report", label: "Biên bản sự cố (incident_report)" },
  { value: "photo", label: "Ảnh minh chứng (photo)" },
  { value: "receipt", label: "Hóa đơn / biên nhận (receipt)" },
  { value: "other", label: "Tài liệu khác (other)" },
];

const ASSESSABLE_STATUSES = new Set([
  "submitted",
  "evidence_gathering",
  "under_assessment",
  "awaiting_final_approval",
]);

export default function ManagerCompensationClaims() {
  const { activeFacility, facilityId, loading: facilityLoading } = useManagerFacility();
  const [filters, setFilters] = useState({
    status: "",
    offsetConsentStatus: "",
    pageNumber: 1,
    pageSize: 20,
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Selected claim detail drawer/modal
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Manual Assessment Form (NO auto-formula — G3-POLICY-01; NO final approval — Option A SoD)
  const [assessmentForm, setAssessmentForm] = useState({
    rootCauseSummary: "",
    liabilityFinding: "under_investigation",
    assessmentNotes: "",
    assessedAmount: "",
    offsetProposedAmount: "",
    offsetTargetInvoiceId: "",
    proofDocumentUrl: "",
  });
  const [savingAssessment, setSavingAssessment] = useState(false);

  // Add manager evidence inline
  const [evidenceTitle, setEvidenceTitle] = useState("");
  const [evidenceDocType, setEvidenceDocType] = useState("inspection_record");
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const loadClaims = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getManagerFacilityClaims(facilityId, filters);
      setData(res);
    } catch (err) {
      setError(err?.message || "Không thể tải danh sách hồ sơ bồi thường.");
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading, filters]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const loadClaimDetail = useCallback(async (claimId) => {
    if (!claimId) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const [det, aud] = await Promise.all([
        compensationClaimService.getManagerClaimDetail(claimId),
        compensationClaimService.getManagerClaimAudit(claimId).catch(() => []),
      ]);
      setDetail(det);
      setAuditTrail(aud);
      setAssessmentForm({
        rootCauseSummary: det.rootCauseSummary || "",
        liabilityFinding: det.liabilityFinding || "under_investigation",
        assessmentNotes: det.assessmentNotes || "",
        assessedAmount: det.assessedAmount != null ? String(det.assessedAmount) : "",
        offsetProposedAmount:
          det.offsetProposedAmount != null ? String(det.offsetProposedAmount) : "",
        offsetTargetInvoiceId:
          det.offsetTargetInvoiceId != null ? String(det.offsetTargetInvoiceId) : "",
        proofDocumentUrl: det.proofDocumentUrl || "",
      });
    } catch (err) {
      setDetailError(err?.message || "Không thể tải chi tiết hồ sơ bồi thường.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  function openDetail(id) {
    setSelectedId(id);
    setDetail(null);
    setAuditTrail([]);
    loadClaimDetail(id);
  }

  async function handleSaveAssessment(readyForFinalApproval) {
    if (!detail) return;
    setDetailError("");
    if (!assessmentForm.rootCauseSummary.trim()) {
      setDetailError("Vui lòng nhập tóm tắt nguyên nhân gốc rễ (rootCauseSummary).");
      return;
    }
    if (readyForFinalApproval && assessmentForm.assessedAmount === "") {
      setDetailError("Vui lòng nhập mức đánh giá thủ công (assessedAmount) trước khi gửi Operations duyệt cuối.");
      return;
    }

    const payload = {
      rootCauseSummary: assessmentForm.rootCauseSummary.trim(),
      liabilityFinding: assessmentForm.liabilityFinding,
      assessmentNotes: assessmentForm.assessmentNotes.trim() || null,
      assessedAmount:
        assessmentForm.assessedAmount !== "" ? Number(assessmentForm.assessedAmount) : null,
      offsetProposedAmount:
        assessmentForm.offsetProposedAmount !== ""
          ? Number(assessmentForm.offsetProposedAmount)
          : null,
      offsetTargetInvoiceId:
        assessmentForm.offsetTargetInvoiceId !== ""
          ? Number(assessmentForm.offsetTargetInvoiceId)
          : null,
      readyForFinalApproval,
      proofDocumentUrl: assessmentForm.proofDocumentUrl.trim() || null,
    };

    setSavingAssessment(true);
    try {
      const updated = await compensationClaimService.assessClaim(detail.id, payload);
      setDetail(updated);
      setNotice(
        readyForFinalApproval
          ? `Đã gửi hồ sơ ${updated.claimNo} sang Business Operations Manager duyệt cuối.`
          : `Đã lưu nháp đánh giá cho hồ sơ ${updated.claimNo}.`
      );
      setTimeout(() => setNotice(""), 4500);
      loadClaims();
      loadClaimDetail(detail.id);
    } catch (err) {
      setDetailError(err?.message || "Không thể lưu đánh giá hồ sơ bồi thường.");
    } finally {
      setSavingAssessment(false);
    }
  }

  async function handleUploadManagerEvidence(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !detail) return;
    setUploadingEvidence(true);
    setDetailError("");
    try {
      const uploaded = await compensationClaimService.uploadEvidenceFile(file);
      await compensationClaimService.addManagerEvidence(detail.id, {
        documentType: evidenceDocType,
        title: evidenceTitle.trim() || file.name,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        objectUrl: uploaded.objectUrl,
        fileSizeBytes: uploaded.fileSizeBytes,
      });
      setEvidenceTitle("");
      setNotice("Đã đính kèm tài liệu chứng cứ vào hồ sơ.");
      setTimeout(() => setNotice(""), 3500);
      loadClaimDetail(detail.id);
    } catch (err) {
      setDetailError(err?.message || "Không thể tải lên chứng cứ.");
    } finally {
      setUploadingEvidence(false);
    }
  }

  const items = data?.items || [];
  const canAssess = detail && ASSESSABLE_STATUSES.has(String(detail.status || "").toLowerCase());

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Hồ sơ Bồi thường Hàng hóa (Facility Manager)</h1>
            {activeFacility && (
              <span className="reference-pill">
                {activeFacility.code} — {activeFacility.name}
              </span>
            )}
          </div>
          <p className="reference-muted mt-0.5">
            Tách biệt hoàn toàn khỏi Hoàn tiền cọc (Refunds). Manager xác minh nguyên nhân &amp; đề xuất đánh giá thủ công; Business Operations Manager duyệt cuối &amp; chi trả độc lập.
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

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 border border-emerald-200">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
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

      {/* Claims Table */}
      <section className="reference-card reference-table-card">
        <div className="reference-card-heading">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-blue-600" />
            <h2>Danh sách yêu cầu bồi thường tại cơ sở</h2>
          </div>
          {data && <span className="reference-pill">{data.totalCount} hồ sơ</span>}
        </div>

        <div className="reference-table-scroll">
          <table className="reference-table">
            <thead>
              <tr>
                <th>Mã hồ sơ</th>
                <th>Tiêu đề &amp; Hợp đồng</th>
                <th>Khách hàng</th>
                <th>Món hàng</th>
                <th>Yêu cầu / Đánh giá</th>
                <th>Đồng thuận cấn trừ</th>
                <th>Trạng thái</th>
                <th className="text-right pr-6">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    Đang tải danh sách hồ sơ bồi thường...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    Chưa có hồ sơ bồi thường nào tại cơ sở này.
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
                        <div className="font-mono text-xs font-bold text-blue-700">{claim.claimNo}</div>
                        <div className="text-[10px] text-slate-400">{formatClaimDateTime(claim.createdAt)}</div>
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900 max-w-xs truncate">{claim.title}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {claim.agreementNo || `HĐ #${claim.agreementId}`}
                          {claim.unitCode ? ` • Ô ${claim.unitCode}` : ""}
                        </div>
                      </td>
                      <td className="text-xs font-medium text-slate-800">
                        {claim.customerName || `#${claim.customerId}`}
                      </td>
                      <td className="text-xs">
                        <div>{claim.itemCount} món • {claim.evidenceCount} chứng cứ</div>
                        {claim.hasUnverifiedItems && (
                          <span className="inline-block mt-0.5 rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
                            {claim.unverifiedItemsCount} chưa xác minh
                          </span>
                        )}
                      </td>
                      <td className="text-xs">
                        <div>YC: <strong>{formatMoneyOrEmpty(claim.requestedAmount)}</strong></div>
                        <div className="text-indigo-700">
                          ĐG: <strong>{formatMoneyOrEmpty(claim.assessedAmount)}</strong>
                        </div>
                      </td>
                      <td>
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${oc.cls}`}>
                          {oc.label}
                        </span>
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
                          <Eye size={13} /> Xem &amp; Đánh giá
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

      {/* Detail & Manual Assessment Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Chi tiết &amp; Đánh giá Hồ sơ Bồi thường (Facility Manager)
                </h2>
                <p className="text-xs text-slate-500">
                  Nhập đánh giá thủ công &amp; gửi sang Business Operations Manager duyệt cuối (không tự tính/áp trần công thức).
                </p>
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
                <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-blue-600" />
                Đang tải chi tiết hồ sơ...
              </div>
            ) : detail ? (
              <>
                <CompensationClaimDetailView detail={detail} auditTrail={auditTrail} />

                {/* Upload Additional Manager Evidence */}
                {canAssess && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Paperclip size={14} className="text-blue-600" />
                      Bổ sung tài liệu / chứng cứ thẩm định (Manager)
                    </h3>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={evidenceDocType}
                        onChange={(e) => setEvidenceDocType(e.target.value)}
                        className="reference-select !w-auto text-xs"
                      >
                        {EVIDENCE_DOC_TYPES.map((dt) => (
                          <option key={dt.value} value={dt.value}>
                            {dt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={evidenceTitle}
                        onChange={(e) => setEvidenceTitle(e.target.value)}
                        placeholder="Tiêu đề tài liệu (tùy chọn)..."
                        className="reference-input flex-1 min-w-[200px] text-xs"
                      />
                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3 py-2 text-xs font-bold text-blue-700 cursor-pointer">
                        <Upload size={13} />
                        <span>{uploadingEvidence ? "Đang tải lên..." : "Tải tệp đính kèm"}</span>
                        <input
                          type="file"
                          className="hidden"
                          disabled={uploadingEvidence}
                          onChange={handleUploadManagerEvidence}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Manual Assessment Form — NO Final Approve / Reject / Payout buttons */}
                {canAssess ? (
                  <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/30 p-5 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-indigo-950">
                        Biểu mẫu Xác minh Nguyên nhân &amp; Đánh giá Thủ công (Facility Manager)
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Lưu ý Separation of Duties (Phương án A): Facility Manager chỉ lập đánh giá và đề xuất, không duyệt tài chính cuối hoặc chi trả.
                      </p>
                    </div>

                    {detail.offsetConsentStatus === "consented" && (
                      <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                        <AlertTriangle size={15} className="shrink-0 text-amber-600" />
                        <span>
                          Khách hàng đã đồng ý cấn trừ trước đó. Thay đổi Số tiền đánh giá, Đề xuất cấn trừ hoặc Hóa đơn đích sẽ tự động đặt lại đồng thuận cấn trừ của khách về trạng thái chờ xác nhận lại.
                        </span>
                      </div>
                    )}

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Tóm tắt nguyên nhân gốc rễ (Root Cause Summary) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="text"
                          required
                          value={assessmentForm.rootCauseSummary}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, rootCauseSummary: e.target.value })
                          }
                          className="reference-input"
                          placeholder="VD: Khớp nối ống nước xuống cấp do chậm bảo trì định kỳ..."
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Kết luận trách nhiệm (Liability Finding) <span className="text-rose-500">*</span>
                        </span>
                        <select
                          value={assessmentForm.liabilityFinding}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, liabilityFinding: e.target.value })
                          }
                          className="reference-select"
                        >
                          {Object.entries(LIABILITY_LABELS).map(([val, lbl]) => (
                            <option key={val} value={val}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Mức đánh giá thủ công (VNĐ — bắt buộc khi gửi duyệt cuối)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={assessmentForm.assessedAmount}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, assessedAmount: e.target.value })
                          }
                          className="reference-input"
                          placeholder="Nhập thủ công (không tự tính công thức)"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Đề xuất cấn trừ công nợ (VNĐ — tùy chọn)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={assessmentForm.offsetProposedAmount}
                          onChange={(e) =>
                            setAssessmentForm({
                              ...assessmentForm,
                              offsetProposedAmount: e.target.value,
                            })
                          }
                          className="reference-input"
                          placeholder="Để trống nếu không đề xuất cấn trừ"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          ID Hóa đơn đích cấn trừ (Invoice ID — tùy chọn)
                        </span>
                        <input
                          type="number"
                          min="1"
                          value={assessmentForm.offsetTargetInvoiceId}
                          onChange={(e) =>
                            setAssessmentForm({
                              ...assessmentForm,
                              offsetTargetInvoiceId: e.target.value,
                            })
                          }
                          className="reference-input"
                          placeholder="VD: 900"
                        />
                      </label>

                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Ghi chú đánh giá chi tiết
                        </span>
                        <textarea
                          rows={3}
                          value={assessmentForm.assessmentNotes}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, assessmentNotes: e.target.value })
                          }
                          className="reference-input !h-auto py-2"
                          placeholder="Đối chiếu hiện trường, chứng từ hóa đơn và đề xuất phương án..."
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-indigo-200/70">
                      <button
                        type="button"
                        disabled={savingAssessment}
                        onClick={() => handleSaveAssessment(false)}
                        className="reference-button-secondary"
                      >
                        <Save size={14} />
                        <span>{savingAssessment ? "Đang lưu..." : "Lưu nháp đánh giá"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingAssessment}
                        onClick={() => handleSaveAssessment(true)}
                        className="reference-button-primary"
                      >
                        <Send size={14} />
                        <span>
                          {savingAssessment
                            ? "Đang gửi..."
                            : "Gửi Business Operations duyệt cuối"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                    Hồ sơ đang ở trạng thái <strong>{detail.status}</strong> — không còn trong giai đoạn đánh giá của Facility Manager.
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
