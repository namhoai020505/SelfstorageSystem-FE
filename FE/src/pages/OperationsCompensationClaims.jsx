import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  RotateCcw,
  Scale,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import compensationClaimService from "../api/compensationClaimService";
import operationsApi from "../services/api/operationsApi";
import CompensationClaimDetailView, {
  CLAIM_STATUS_META,
  OFFSET_CONSENT_META,
  formatClaimDateTime,
  formatMoneyOrEmpty,
} from "../components/CompensationClaimDetailView";

const STATUS_PILLS = [
  { value: "awaiting_final_approval", label: "Chờ duyệt cuối" },
  { value: "approved", label: "Đã duyệt (Chờ chi)" },
  { value: "partially_settled", label: "Chi một phần" },
  { value: "settled", label: "Đã quyết toán" },
  { value: "rejected", label: "Từ chối" },
  { value: "", label: "Tất cả" },
];

export default function OperationsCompensationClaims() {
  const [facilities, setFacilities] = useState([]);
  const [filters, setFilters] = useState({
    facilityId: "",
    status: "awaiting_final_approval",
    offsetConsentStatus: "",
    pageNumber: 1,
    pageSize: 20,
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Selected claim modal
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Final Decision form
  const [decisionNote, setDecisionNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  // Payout form (NO auto-calculation of cashPayoutAmount — G3-POLICY-01!)
  const [payoutForm, setPayoutForm] = useState({
    cashPayoutAmount: "",
    payoutReference: "",
    paidAt: new Date().toISOString().slice(0, 16),
    proofDocumentUrl: "",
    markAsSettled: true,
    note: "",
    uploadedEvidence: null,
  });
  const [uploadingProof, setUploadingProof] = useState(false);
  const [recordingPayout, setRecordingPayout] = useState(false);

  useEffect(() => {
    operationsApi.getFacilities({ PageSize: 100 }).then(
      (res) => setFacilities(res?.items || []),
      () => setFacilities([])
    );
  }, []);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getOperationsClaims(filters);
      setData(res);
    } catch (err) {
      setError(err?.message || "Không thể tải danh sách hồ sơ bồi thường toàn chuỗi.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const loadDetail = useCallback(async (claimId) => {
    if (!claimId) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const [det, aud] = await Promise.all([
        compensationClaimService.getOperationsClaimDetail(claimId),
        compensationClaimService.getOperationsClaimAudit(claimId).catch(() => []),
      ]);
      setDetail(det);
      setAuditTrail(aud);
      setDecisionNote("");
      setPayoutForm({
        cashPayoutAmount: "",
        payoutReference: "",
        paidAt: new Date().toISOString().slice(0, 16),
        proofDocumentUrl: det.proofDocumentUrl || "",
        markAsSettled: true,
        note: "",
        uploadedEvidence: null,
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
    loadDetail(id);
  }

  async function handleFinalDecision(decision) {
    if (!detail) return;
    setDetailError("");

    if (
      (decision === "rejected" || decision === "return_for_reassessment") &&
      !decisionNote.trim()
    ) {
      setDetailError("Bắt buộc nhập lý do / ghi chú khi từ chối hoặc trả lại đánh giá lại.");
      return;
    }

    if (
      decision === "approved" &&
      detail.offsetConsentStatus === "pending_customer_consent"
    ) {
      setDetailError(
        "Chưa thể phê duyệt cuối vì khách hàng chưa xác nhận đồng ý/từ chối đề xuất cấn trừ."
      );
      return;
    }

    setDeciding(true);
    try {
      const updated = await compensationClaimService.decideFinalClaim(detail.id, {
        decision,
        note: decisionNote.trim() || null,
      });
      setDetail(updated);
      const labelMap = {
        approved: "đã phê duyệt cuối",
        rejected: "đã từ chối",
        return_for_reassessment: "đã trả về Facility Manager đánh giá lại",
      };
      setNotice(`Hồ sơ ${updated.claimNo} ${labelMap[decision] || "đã cập nhật"}.`);
      setTimeout(() => setNotice(""), 4500);
      loadClaims();
      loadDetail(detail.id);
    } catch (err) {
      setDetailError(err?.message || "Không thể thực hiện quyết định cuối cùng.");
    } finally {
      setDeciding(false);
    }
  }

  async function handleUploadPayoutProof(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingProof(true);
    setDetailError("");
    try {
      const uploaded = await compensationClaimService.uploadEvidenceFile(file);
      setPayoutForm((prev) => ({
        ...prev,
        proofDocumentUrl: uploaded.objectUrl,
        uploadedEvidence: {
          documentType: "payout_proof",
          title: `Chứng từ chi trả — ${file.name}`,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          objectUrl: uploaded.objectUrl,
          fileSizeBytes: uploaded.fileSizeBytes,
        },
      }));
    } catch (err) {
      setDetailError(err?.message || "Không thể tải lên chứng từ UNC.");
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleRecordPayout(e) {
    e.preventDefault();
    if (!detail) return;
    setDetailError("");

    if (payoutForm.cashPayoutAmount === "") {
      setDetailError("Vui lòng nhập số tiền chi trả thực tế (nhập 0 nếu quyết toán cấn trừ 100%).");
      return;
    }
    const amount = Number(payoutForm.cashPayoutAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setDetailError("Số tiền chi trả phải >= 0.");
      return;
    }
    if (amount > 0 && !payoutForm.payoutReference.trim()) {
      setDetailError("Bắt buộc nhập mã giao dịch / số chứng từ UNC khi số tiền chi > 0.");
      return;
    }
    if (!payoutForm.proofDocumentUrl.trim() && !payoutForm.uploadedEvidence) {
      setDetailError("Bắt buộc đính kèm chứng từ chi trả / quyết toán (UNC).");
      return;
    }

    const payload = {
      cashPayoutAmount: amount,
      payoutReference: payoutForm.payoutReference.trim() || null,
      paidAt: payoutForm.paidAt ? new Date(payoutForm.paidAt).toISOString() : new Date().toISOString(),
      proofDocumentUrl: payoutForm.proofDocumentUrl.trim() || null,
      markAsSettled: Boolean(payoutForm.markAsSettled),
      note: payoutForm.note.trim() || null,
      ...(payoutForm.uploadedEvidence ? { evidence: payoutForm.uploadedEvidence } : {}),
    };

    setRecordingPayout(true);
    try {
      const updated = await compensationClaimService.recordPayout(detail.id, payload);
      setDetail(updated);
      setNotice(
        payoutForm.markAsSettled
          ? `Đã ghi nhận chi trả và quyết toán hoàn tất hồ sơ ${updated.claimNo} (settled).`
          : `Đã ghi nhận chi trả đợt hiện tại cho hồ sơ ${updated.claimNo} (partially_settled).`
      );
      setTimeout(() => setNotice(""), 5000);
      loadClaims();
      loadDetail(detail.id);
    } catch (err) {
      setDetailError(err?.message || "Không thể ghi nhận chi trả bồi thường.");
    } finally {
      setRecordingPayout(false);
    }
  }

  const items = data?.items || [];
  const statusLower = String(detail?.status || "").toLowerCase();
  const canDecideFinal = statusLower === "awaiting_final_approval" || statusLower === "escalated";
  const canRecordPayout = statusLower === "approved" || statusLower === "partially_settled";
  const blockedByPendingConsent = detail?.offsetConsentStatus === "pending_customer_consent";

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Duyệt cuối &amp; Chi trả Bồi thường (Operations)</h1>
            <span className="reference-pill">SYS-OPS • OPTION A</span>
          </div>
          <p className="reference-muted mt-0.5">
            Phê duyệt tài chính độc lập toàn chuỗi và ghi nhận chi trả bồi thường kèm chứng từ UNC (tách biệt hoàn toàn khỏi Refunds).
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

      {/* Filters */}
      <section className="reference-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_PILLS.map((pill) => (
            <button
              key={pill.value || "all"}
              type="button"
              onClick={() => setFilters({ ...filters, status: pill.value, pageNumber: 1 })}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filters.status === pill.value
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <select
            value={filters.facilityId}
            onChange={(e) => setFilters({ ...filters, facilityId: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto text-xs"
          >
            <option value="">Tất cả cơ sở (Toàn hệ thống)</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} — {f.name}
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
            <h2>Hàng đợi Hồ sơ Bồi thường Toàn hệ thống</h2>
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
                <th>Đánh giá / Cấn trừ / Đã chi</th>
                <th>Đồng thuận cấn trừ</th>
                <th>Trạng thái</th>
                <th className="text-right pr-6">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    Đang tải danh sách hồ sơ bồi thường...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    Không có hồ sơ nào khớp bộ lọc hiện tại.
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
                      <td className="text-xs">
                        <div className="font-semibold text-slate-900">
                          {claim.facilityName || `Facility #${claim.facilityId}`}
                        </div>
                        <div className="text-slate-500">
                          {claim.customerName || `#${claim.customerId}`} • {claim.agreementNo || `#${claim.agreementId}`}
                        </div>
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900 max-w-xs truncate">{claim.title}</div>
                        {claim.hasUnverifiedItems && (
                          <span className="inline-block mt-0.5 rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
                            {claim.unverifiedItemsCount} món chưa xác minh
                          </span>
                        )}
                      </td>
                      <td className="text-xs space-y-0.5">
                        <div>ĐG: <strong className="text-indigo-700">{formatMoneyOrEmpty(claim.assessedAmount)}</strong></div>
                        <div>Cấn trừ: <strong>{formatMoneyOrEmpty(claim.offsetAmount ?? claim.offsetProposedAmount ?? 0)}</strong></div>
                        <div>Đã chi: <strong className="text-emerald-700">{formatMoneyOrEmpty(claim.cashPayoutAmount)}</strong></div>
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
                          <Eye size={13} /> Xử lý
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

      {/* Detail + Final Decision + Payout Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Phê duyệt cuối &amp; Ghi nhận Chi trả Bồi thường (Business Operations)
                </h2>
                <p className="text-xs text-slate-500">
                  Sổ cái bồi thường tách biệt hoàn toàn khỏi Refunds; nhập số tiền chi trả thủ công kèm chứng từ UNC.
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

                {/* Panel 1: Final Decision (when awaiting_final_approval / escalated) */}
                {canDecideFinal && (
                  <div className="rounded-xl border-2 border-amber-200 bg-amber-50/30 p-5 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-amber-950">
                        Quyết định Tài chính Cuối cùng (Final Decision)
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        PUT /api/v1/operations/compensation-claims/{detail.id}/final-decision
                      </p>
                    </div>

                    {blockedByPendingConsent && (
                      <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                        <AlertTriangle size={15} className="shrink-0 text-rose-600" />
                        <span>
                          Nút <strong>Phê duyệt cuối</strong> đang bị khóa vì khách hàng chưa xác nhận đồng ý/từ chối đề xuất cấn trừ (`pending_customer_consent`). Bạn vẫn có thể Trả đánh giá lại hoặc Từ chối.
                        </span>
                      </div>
                    )}

                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-700">
                        Ghi chú quyết định (bắt buộc nếu Từ chối hoặc Trả đánh giá lại)
                      </span>
                      <textarea
                        rows={2}
                        value={decisionNote}
                        onChange={(e) => setDecisionNote(e.target.value)}
                        className="reference-input !h-auto py-2"
                        placeholder="Nhập căn cứ phê duyệt, lý do từ chối hoặc yêu cầu đánh giá bổ sung..."
                      />
                    </label>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-amber-200/70">
                      <button
                        type="button"
                        disabled={deciding}
                        onClick={() => handleFinalDecision("return_for_reassessment")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3.5 py-2 text-xs font-bold text-amber-900 transition cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw size={14} />
                        <span>Trả đánh giá lại</span>
                      </button>

                      <button
                        type="button"
                        disabled={deciding}
                        onClick={() => handleFinalDecision("rejected")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 text-xs font-bold text-rose-700 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        <span>Từ chối</span>
                      </button>

                      <button
                        type="button"
                        disabled={deciding || blockedByPendingConsent}
                        title={
                          blockedByPendingConsent
                            ? "Chờ khách xác nhận đồng thuận cấn trừ"
                            : "Phê duyệt cuối hồ sơ bồi thường"
                        }
                        onClick={() => handleFinalDecision("approved")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 size={14} />
                        <span>{deciding ? "Đang xử lý..." : "Phê duyệt cuối (Approve)"}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Panel 2: Record Payout (when approved / partially_settled) */}
                {canRecordPayout && (
                  <form
                    onSubmit={handleRecordPayout}
                    className="rounded-xl border-2 border-emerald-200 bg-emerald-50/30 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                          <Banknote size={16} className="text-emerald-700" />
                          Ghi nhận Chi trả Bồi thường &amp; Chứng từ UNC
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Hỗ trợ chi 1 lần, chi nhiều đợt (`partially_settled` → `settled`), hoặc chi `0đ` nếu cấn trừ 100%.
                        </p>
                      </div>
                    </div>

                    {/* Read-only reconciliation reference (NEVER auto-fills cashPayoutAmount!) */}
                    <div className="rounded-lg bg-white border border-emerald-200/80 p-3 text-xs text-slate-700 space-y-1">
                      <div>
                        <strong>Đối chiếu tham khảo (chỉ đọc):</strong> Mức đánh giá đã duyệt:{" "}
                        <strong>{formatMoneyOrEmpty(detail.assessedAmount)}</strong> · Cấn trừ đã đồng thuận:{" "}
                        <strong>{formatMoneyOrEmpty(detail.offsetAmount ?? 0)}</strong> · Đã chi lũy kế trước đó:{" "}
                        <strong>{formatMoneyOrEmpty(detail.cashPayoutAmount ?? 0)}</strong>.
                      </div>
                      <div className="text-[11px] text-amber-800">
                        Lưu ý sổ cái: Khoản chi bồi thường lưu độc lập khỏi `core.refunds` và khoản cấn trừ đồng thuận chưa tự động cập nhật `core.invoices.paid_amount`.
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Số tiền chi đợt này (VNĐ) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          required
                          value={payoutForm.cashPayoutAmount}
                          onChange={(e) =>
                            setPayoutForm({ ...payoutForm, cashPayoutAmount: e.target.value })
                          }
                          className="reference-input"
                          placeholder="Nhập thủ công (0 nếu cấn trừ 100%)"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Mã GD / Số UNC (bắt buộc nếu &gt; 0)
                        </span>
                        <input
                          type="text"
                          value={payoutForm.payoutReference}
                          onChange={(e) =>
                            setPayoutForm({ ...payoutForm, payoutReference: e.target.value })
                          }
                          className="reference-input font-mono"
                          placeholder="VD: VCB-UNC-20261208-01"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Thời điểm chi trả
                        </span>
                        <input
                          type="datetime-local"
                          value={payoutForm.paidAt}
                          onChange={(e) =>
                            setPayoutForm({ ...payoutForm, paidAt: e.target.value })
                          }
                          className="reference-input"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2 items-end">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Đường dẫn chứng từ UNC (hoặc tải tệp bên cạnh) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="text"
                          value={payoutForm.proofDocumentUrl}
                          onChange={(e) =>
                            setPayoutForm({ ...payoutForm, proofDocumentUrl: e.target.value })
                          }
                          className="reference-input font-mono text-xs"
                          placeholder="/uploads/payouts/unc-01.pdf hoặc https://..."
                        />
                      </label>

                      <div>
                        <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 cursor-pointer">
                          <Upload size={14} />
                          <span>
                            {uploadingProof
                              ? "Đang tải lên UNC..."
                              : payoutForm.uploadedEvidence
                              ? `Đã tải: ${payoutForm.uploadedEvidence.fileName}`
                              : "Tải lên ảnh / PDF Ủy nhiệm chi"}
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            disabled={uploadingProof}
                            onChange={handleUploadPayoutProof}
                          />
                        </label>
                      </div>
                    </div>

                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-700">
                        Ghi chú đợt chi trả
                      </span>
                      <input
                        type="text"
                        value={payoutForm.note}
                        onChange={(e) => setPayoutForm({ ...payoutForm, note: e.target.value })}
                        className="reference-input"
                        placeholder="VD: Chuyển khoản bồi thường đợt 1 / đợt quyết toán cuối..."
                      />
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-200/70">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={payoutForm.markAsSettled}
                          onChange={(e) =>
                            setPayoutForm({ ...payoutForm, markAsSettled: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                        />
                        <span>Đánh dấu đã quyết toán hoàn tất (`settled`) — bỏ chọn nếu chi nhiều đợt</span>
                      </label>

                      <button
                        type="submit"
                        disabled={recordingPayout || uploadingProof}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <Banknote size={14} />
                        <span>
                          {recordingPayout ? "Đang ghi nhận..." : "Ghi nhận chi trả bồi thường"}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
