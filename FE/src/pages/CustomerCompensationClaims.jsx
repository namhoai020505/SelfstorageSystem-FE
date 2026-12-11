import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import SelectDropdown from "@/components/ui/select-dropdown";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import customerRentalService from "../api/customerRentalService";
import customerSupportService from "../api/customerSupportService";
import compensationClaimService, {
  CLAIM_STATUS_LABELS,
  EVIDENCE_DOCUMENT_TYPES,
  OFFSET_CONSENT_LABELS,
  uploadClaimEvidenceFiles,
} from "../api/compensationClaimService";

function formatMoney(value) {
  if (value == null || value === "") return "Chưa xác định";
  return `${Number(value).toLocaleString("vi-VN")} đ`;
}

const WITHDRAWABLE_STATUSES = new Set([
  "submitted",
  "evidence_gathering",
  "under_assessment",
  "awaiting_final_approval",
]);

export default function CustomerCompensationClaims() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create form state
  const [createOpen, setCreateOpen] = useState(false);
  const [rentals, setRentals] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [storedItems, setStoredItems] = useState([]);
  const [agreementId, setAgreementId] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [title, setTitle] = useState("");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [incidentOccurredAt, setIncidentOccurredAt] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState({});
  const [itemMetaMap, setItemMetaMap] = useState({});
  const [customItems, setCustomItems] = useState([]);
  const [evidenceType, setEvidenceType] = useState("photo");
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState("");

  // Detail actions state
  const [consentModal, setConsentModal] = useState(null); // { consent: true|false }
  const [consentNote, setConsentNote] = useState("");
  const [consentFiles, setConsentFiles] = useState([]);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState("");

  const [extraEvidenceType, setExtraEvidenceType] = useState("photo");
  const [extraEvidenceFiles, setExtraEvidenceFiles] = useState([]);
  const [extraEvidenceSaving, setExtraEvidenceSaving] = useState(false);

  const [withdrawing, setWithdrawing] = useState(false);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getMyClaims({ pageNumber: 1, pageSize: 50 });
      setClaims(Array.isArray(res?.items) ? res.items : []);
    } catch (err) {
      setError(err?.message || "Không thể tải danh sách hồ sơ bồi thường.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  useEffect(() => {
    if (!createOpen && !consentModal) return;
    const handleKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (consentModal && !consentSaving) setConsentModal(null);
      else if (createOpen && !submitting) setCreateOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createOpen, submitting, consentModal, consentSaving]);

  const openClaimDetail = async (id) => {
    setDetailLoading(true);
    try {
      const detail = await compensationClaimService.getMyClaimDetail(id);
      setSelectedClaim(detail);
    } catch (err) {
      setError(err?.message || "Không thể tải chi tiết hồ sơ.");
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreateModal = async () => {
    setCreateError("");
    setCreateOpen(true);
    try {
      const [myRentals, myTickets] = await Promise.all([
        customerRentalService.getMyRentals(),
        customerSupportService.getTickets().catch(() => []),
      ]);
      const list = Array.isArray(myRentals) ? myRentals : [];
      setRentals(list);
      setTickets(Array.isArray(myTickets) ? myTickets : []);
      if (list.length > 0 && !agreementId) {
        setAgreementId(String(list[0].agreementId));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!createOpen || !agreementId) {
      setStoredItems([]);
      return;
    }
    customerRentalService
      .getStoredItems(agreementId)
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.items || []);
        setStoredItems(list);
      })
      .catch(() => setStoredItems([]));
  }, [createOpen, agreementId]);

  const matchingTickets = useMemo(() => {
    if (!agreementId) return tickets;
    return tickets.filter((tk) => !tk.agreementId || String(tk.agreementId) === String(agreementId));
  }, [tickets, agreementId]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!agreementId || !title.trim() || !incidentDescription.trim()) {
      setCreateError("Vui lòng chọn hợp đồng và nhập tiêu đề, mô tả sự cố.");
      return;
    }
    setSubmitting(true);
    setCreateError("");
    try {
      const uploadedEvidences = await uploadClaimEvidenceFiles(evidenceFiles, evidenceType);
      const declaredClaimItems = storedItems
        .filter((it) => selectedItemIds[it.id])
        .map((it) => {
          const meta = itemMetaMap[it.id] || {};
          return {
            storedItemId: it.id,
            quantityClaimed: Math.max(1, Number(meta.quantityClaimed || it.quantity || 1)),
            damageDescription: meta.damageDescription || null,
            requestedItemAmount:
              meta.requestedItemAmount !== undefined && meta.requestedItemAmount !== ""
                ? Number(meta.requestedItemAmount)
                : null,
          };
        });

      const extraClaimItems = customItems
        .filter((it) => it.itemName && it.itemName.trim())
        .map((it) => ({
          storedItemId: null,
          itemName: it.itemName.trim(),
          category: it.category || "personal",
          quantityClaimed: Math.max(1, Number(it.quantityClaimed || 1)),
          damageDescription: it.damageDescription || null,
          requestedItemAmount:
            it.requestedItemAmount !== undefined && it.requestedItemAmount !== ""
              ? Number(it.requestedItemAmount)
              : null,
        }));

      const payload = {
        agreementId: Number(agreementId),
        ticketId: ticketId ? Number(ticketId) : null,
        title: title.trim(),
        incidentDescription: incidentDescription.trim(),
        incidentOccurredAt: incidentOccurredAt ? new Date(incidentOccurredAt).toISOString() : null,
        requestedAmount: requestedAmount.trim() !== "" ? Number(requestedAmount) : null,
        currency: "VND",
        items: [...declaredClaimItems, ...extraClaimItems],
        evidences: uploadedEvidences,
      };

      const created = await compensationClaimService.createClaim(payload);
      setCreateOpen(false);
      setTitle("");
      setIncidentDescription("");
      setRequestedAmount("");
      setSelectedItemIds({});
      setCustomItems([]);
      setEvidenceFiles([]);
      await loadClaims();
      if (created?.id) setSelectedClaim(created);
    } catch (err) {
      setCreateError(err?.message || "Không thể gửi hồ sơ bồi thường.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitConsent = async (e) => {
    e.preventDefault();
    if (!selectedClaim?.id || !consentModal) return;
    setConsentSaving(true);
    setConsentError("");
    try {
      const uploaded = await uploadClaimEvidenceFiles(consentFiles, "offset_consent_proof");
      const updated = await compensationClaimService.respondOffsetConsent(selectedClaim.id, {
        consent: consentModal.consent,
        note: consentNote.trim() || null,
        evidence: uploaded[0] || null,
      });
      setSelectedClaim(updated);
      setConsentModal(null);
      setConsentNote("");
      setConsentFiles([]);
      loadClaims();
    } catch (err) {
      setConsentError(err?.message || "Không thể ghi nhận phản hồi đồng thuận.");
    } finally {
      setConsentSaving(false);
    }
  };

  const handleUploadExtraEvidence = async (e) => {
    e.preventDefault();
    if (!selectedClaim?.id || extraEvidenceFiles.length === 0) return;
    setExtraEvidenceSaving(true);
    try {
      const uploaded = await uploadClaimEvidenceFiles(extraEvidenceFiles, extraEvidenceType);
      for (const ev of uploaded) {
        await compensationClaimService.addCustomerEvidence(selectedClaim.id, ev);
      }
      setExtraEvidenceFiles([]);
      await openClaimDetail(selectedClaim.id);
    } catch (err) {
      setError(err?.message || "Không thể bổ sung chứng cứ.");
    } finally {
      setExtraEvidenceSaving(false);
    }
  };

  const handleWithdraw = async () => {
    if (!selectedClaim?.id || withdrawing) return;
    setWithdrawing(true);
    try {
      const updated = await compensationClaimService.withdrawClaim(selectedClaim.id, "Khách hàng chủ động rút đơn");
      setSelectedClaim(updated);
      loadClaims();
    } catch (err) {
      setError(err?.message || "Không thể rút đơn.");
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-900 dark:text-zinc-100">
      <PageBackground />
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Yêu cầu bồi thường hàng hóa</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Luồng bồi thường độc lập với Hoàn tiền/Cọc (`Refunds`). Hỗ trợ chọn đồ đã khai báo (kể cả chưa xác minh) hoặc bổ sung đồ mới.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">add_circle</span>
            Gửi yêu cầu bồi thường
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.35fr] gap-6">
          {/* Left: Claim list */}
          <div className="rounded-2xl border border-zinc-200 bg-white/95 p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/95 space-y-3">
            <h2 className="text-sm font-bold border-b border-zinc-100 dark:border-zinc-800 pb-2.5">
              Hồ sơ của tôi ({claims.length})
            </h2>
            {loading ? (
              <p className="py-8 text-center text-xs text-zinc-500">Đang tải...</p>
            ) : claims.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">Bạn chưa gửi hồ sơ bồi thường nào.</p>
            ) : (
              <div className="space-y-2.5">
                {claims.map((claim) => {
                  const isActive = selectedClaim?.id === claim.id;
                  return (
                    <button
                      key={claim.id}
                      type="button"
                      onClick={() => openClaimDetail(claim.id)}
                      className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer space-y-1.5 ${
                        isActive
                          ? "border-blue-500 bg-blue-50/60 dark:bg-blue-950/30"
                          : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-blue-700 dark:text-blue-400">
                          {claim.claimNo || `#${claim.id}`}
                        </span>
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {CLAIM_STATUS_LABELS[claim.status] || claim.status}
                        </span>
                      </div>
                      <p className="text-xs font-bold line-clamp-1">{claim.title}</p>
                      <p className="text-[11px] text-zinc-500">
                        Yêu cầu: <strong>{formatMoney(claim.requestedAmount)}</strong>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Detail */}
          <div className="rounded-2xl border border-zinc-200 bg-white/95 p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/95">
            {detailLoading ? (
              <p className="py-12 text-center text-xs text-zinc-500">Đang tải chi tiết hồ sơ...</p>
            ) : !selectedClaim ? (
              <p className="py-12 text-center text-xs text-zinc-500">
                Chọn một hồ sơ ở danh sách bên trái để xem chi tiết 4 khoản tiền, chứng cứ và phản hồi đồng thuận.
              </p>
            ) : (
              <div className="space-y-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  <div>
                    <span className="font-mono text-xs font-bold text-blue-600">{selectedClaim.claimNo || `#${selectedClaim.id}`}</span>
                    <h2 className="text-base font-extrabold mt-0.5">{selectedClaim.title}</h2>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Trạng thái: <strong>{CLAIM_STATUS_LABELS[selectedClaim.status] || selectedClaim.status}</strong>
                    </p>
                  </div>
                  {WITHDRAWABLE_STATUSES.has(selectedClaim.status) && (
                    <button
                      type="button"
                      disabled={withdrawing}
                      onClick={handleWithdraw}
                      className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      {withdrawing ? "Đang rút..." : "Rút đơn"}
                    </button>
                  )}
                </div>

                {/* 4 separate money cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717A] dark:text-zinc-400">Số yêu cầu</span>
                    <strong className="text-sm tabular-nums text-[#0B1C30] dark:text-[#F4F4F5]">{formatMoney(selectedClaim.requestedAmount)}</strong>
                  </div>
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717A] dark:text-zinc-400">Số đánh giá</span>
                    <strong className="text-sm tabular-nums text-[#2563EB] dark:text-blue-400">
                      {formatMoney(selectedClaim.assessedAmount)}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717A] dark:text-zinc-400">Cấn trừ đồng thuận</span>
                    <strong className="text-sm tabular-nums text-[#D97706] dark:text-amber-400">
                      {formatMoney(selectedClaim.offsetAmount ?? selectedClaim.offsetProposedAmount)}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717A] dark:text-zinc-400">Chi thực tế</span>
                    <strong className="text-sm tabular-nums text-[#059669] dark:text-emerald-400">
                      {formatMoney(selectedClaim.cashPayoutAmount)}
                    </strong>
                  </div>
                </div>

                {/* Offset Consent Banner */}
                {selectedClaim.offsetConsentStatus === "pending_customer_consent" && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 space-y-2.5 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-100">
                    <p className="font-bold text-sm">Cần xác nhận đồng thuận cấn trừ công nợ</p>
                    <p className="text-xs leading-relaxed">
                      Quản lý cơ sở đề xuất cấn trừ{" "}
                      <strong>{formatMoney(selectedClaim.offsetProposedAmount)}</strong> vào hóa đơn{" "}
                      <strong className="font-mono">{selectedClaim.offsetTargetInvoiceNo || `#${selectedClaim.offsetTargetInvoiceId}`}</strong>.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConsentError("");
                          setConsentModal({ consent: true });
                        }}
                        className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Đồng ý cấn trừ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConsentError("");
                          setConsentModal({ consent: false });
                        }}
                        className="rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        Từ chối (nhận chuyển khoản)
                      </button>
                    </div>
                  </div>
                )}

                {selectedClaim.offsetConsentStatus && selectedClaim.offsetConsentStatus !== "none" && (
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Trạng thái đồng thuận cấn trừ:{" "}
                    <strong>{OFFSET_CONSENT_LABELS[selectedClaim.offsetConsentStatus] || selectedClaim.offsetConsentStatus}</strong>
                  </p>
                )}

                {(selectedClaim.status === "partially_settled" || selectedClaim.status === "settled") && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-950 space-y-1 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-100">
                    <p className="font-bold">Thông tin chi trả bồi thường</p>
                    <p>Mã giao dịch / UNC: <strong className="font-mono">{selectedClaim.payoutReference || "—"}</strong></p>
                    {selectedClaim.payoutPaidAt && (
                      <p>Thời gian chi: {new Date(selectedClaim.payoutPaidAt).toLocaleString("vi-VN")}</p>
                    )}
                    {selectedClaim.payoutProofDocumentUrl && (
                      <a
                        href={selectedClaim.payoutProofDocumentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block font-bold text-emerald-700 underline"
                      >
                        Tải chứng từ chi trả →
                      </a>
                    )}
                  </div>
                )}

                <div>
                  <h3 className="font-bold text-zinc-700 dark:text-zinc-300 mb-1">Mô tả sự cố</h3>
                  <p className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/40 whitespace-pre-wrap">
                    {selectedClaim.incidentDescription}
                  </p>
                </div>

                {Array.isArray(selectedClaim.items) && selectedClaim.items.length > 0 && (
                  <div>
                    <h3 className="font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Hàng hóa bị ảnh hưởng ({selectedClaim.items.length})
                    </h3>
                    <div className="space-y-1.5">
                      {selectedClaim.items.map((it, idx) => (
                        <div
                          key={it.id || idx}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800"
                        >
                          <div>
                            <span className="font-bold">{it.itemName}</span>{" "}
                            <span className="text-zinc-500">×{it.quantityClaimed}</span>
                            {it.damageDescription && (
                              <p className="text-[11px] text-zinc-500">{it.damageDescription}</p>
                            )}
                          </div>
                          <span className="font-semibold">
                            {it.requestedItemAmount != null ? formatMoney(it.requestedItemAmount) : "Chưa định giá"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {Array.isArray(selectedClaim.evidences) && selectedClaim.evidences.length > 0 && (
                  <div>
                    <h3 className="font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Chứng cứ &amp; Tài liệu đính kèm ({selectedClaim.evidences.length})
                    </h3>
                    <div className="space-y-1.5">
                      {selectedClaim.evidences.map((ev, idx) => (
                        <div
                          key={ev.id || idx}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {ev.title || ev.fileName || `Tài liệu #${idx + 1}`}
                            </span>
                            <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                              {ev.documentType}
                            </span>
                          </div>
                          {ev.objectUrl && (
                            <a
                              href={ev.objectUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-[#2563EB] dark:text-blue-400 hover:underline"
                            >
                              Xem tệp →
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add extra evidence */}
                <form onSubmit={handleUploadExtraEvidence} className="rounded-xl border border-zinc-200 p-3 space-y-2 dark:border-zinc-800">
                  <p className="font-bold">Bổ sung chứng cứ</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <SelectDropdown
                      value={extraEvidenceType}
                      onChange={(e) => setExtraEvidenceType(e.target.value)}
                      className="min-w-[200px]"
                    >
                      {EVIDENCE_DOCUMENT_TYPES.map((dt) => (
                        <option key={dt.value} value={dt.value}>{dt.label}</option>
                      ))}
                    </SelectDropdown>
                    <input
                      type="file"
                      multiple
                      onChange={(e) => setExtraEvidenceFiles(Array.from(e.target.files || []))}
                      className="text-xs"
                    />
                    <button
                      type="submit"
                      disabled={extraEvidenceSaving || extraEvidenceFiles.length === 0}
                      className="rounded-lg bg-zinc-900 px-3 py-1.5 font-bold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                    >
                      {extraEvidenceSaving ? "Đang tải lên..." : "Tải lên"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />

      {/* Create Claim Modal */}
      {createOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && !submitting && setCreateOpen(false)}
          >
            <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-[#E4E4E7] bg-white p-6 text-[#0B1C30] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.10)] dark:border-zinc-800 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.60)]">
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <h2 className="text-lg font-extrabold">Gửi yêu cầu bồi thường hàng hóa</h2>
                <button
                  type="button"
                  onClick={() => !submitting && setCreateOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="mt-4 flex-1 overflow-y-auto space-y-3.5 pr-1 text-xs">
                {createError && (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 font-semibold text-[#991B1B] dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                    {createError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-bold block mb-1">Hợp đồng *</span>
                    <SelectDropdown
                      required
                      value={agreementId}
                      onChange={(e) => setAgreementId(e.target.value)}
                      className="w-full"
                    >
                      <option value="">-- Chọn hợp đồng --</option>
                      {rentals.map((r) => (
                        <option key={r.agreementId} value={r.agreementId}>
                          {r.agreementNo || `#${r.agreementId}`} • {r.unitCode}
                        </option>
                      ))}
                    </SelectDropdown>
                  </label>

                  <label className="block">
                    <span className="font-bold block mb-1">Ticket sự cố liên quan (tùy chọn)</span>
                    <SelectDropdown
                      value={ticketId}
                      onChange={(e) => setTicketId(e.target.value)}
                      className="w-full"
                    >
                      <option value="">-- Không gắn ticket --</option>
                      {matchingTickets.map((tk) => (
                        <option key={tk.id} value={tk.id}>
                          {tk.ticketNo} • {tk.subject}
                        </option>
                      ))}
                    </SelectDropdown>
                  </label>
                </div>

                <label className="block">
                  <span className="font-bold">Tiêu đề sự cố *</span>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Hư hỏng hàng hóa do dột mái kho"
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </label>

                <label className="block">
                  <span className="font-bold">Mô tả chi tiết *</span>
                  <textarea
                    required
                    rows="3"
                    value={incidentDescription}
                    onChange={(e) => setIncidentDescription(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-bold">Thời điểm phát hiện (tùy chọn)</span>
                    <input
                      type="datetime-local"
                      value={incidentOccurredAt}
                      onChange={(e) => setIncidentOccurredAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="font-bold">Số tiền đề xuất thủ công (VNĐ, tùy chọn)</span>
                    <input
                      type="number"
                      min="0"
                      value={requestedAmount}
                      onChange={(e) => setRequestedAmount(e.target.value)}
                      placeholder="Để trống nếu chưa tự định giá"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 tabular-nums text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                </div>

                {/* Stored items selection (allows unverified) */}
                {storedItems.length > 0 && (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2">
                    <p className="font-bold">Chọn hàng đã khai báo bị ảnh hưởng (cho phép chọn cả món chưa xác minh)</p>
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {storedItems.map((it) => {
                        const checked = Boolean(selectedItemIds[it.id]);
                        return (
                          <div key={it.id} className="rounded-lg border border-zinc-100 dark:border-zinc-800 p-2 space-y-1.5">
                            <label className="flex items-center justify-between gap-2 cursor-pointer">
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSelectedItemIds((prev) => ({ ...prev, [it.id]: e.target.checked }))
                                  }
                                />
                                <span className="font-semibold">{it.itemName} (SL: {it.quantity})</span>
                              </span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                it.verificationStatus === "verified"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}>
                                {it.verificationStatus === "verified" ? "Đã xác minh" : "Chưa xác minh"}
                              </span>
                            </label>
                            {checked && (
                              <div className="grid grid-cols-3 gap-2 pl-5">
                                <input
                                  type="number"
                                  min="1"
                                  placeholder="SL hư hỏng"
                                  value={itemMetaMap[it.id]?.quantityClaimed ?? it.quantity}
                                  onChange={(e) =>
                                    setItemMetaMap((prev) => ({
                                      ...prev,
                                      [it.id]: { ...prev[it.id], quantityClaimed: e.target.value },
                                    }))
                                  }
                                  className="rounded-lg border border-zinc-200 bg-white px-2 py-1 tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                                />
                                <input
                                  type="text"
                                  placeholder="Mô tả hư hỏng"
                                  value={itemMetaMap[it.id]?.damageDescription ?? ""}
                                  onChange={(e) =>
                                    setItemMetaMap((prev) => ({
                                      ...prev,
                                      [it.id]: { ...prev[it.id], damageDescription: e.target.value },
                                    }))
                                  }
                                  className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                                />
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="Giá trị đề xuất"
                                  value={itemMetaMap[it.id]?.requestedItemAmount ?? ""}
                                  onChange={(e) =>
                                    setItemMetaMap((prev) => ({
                                      ...prev,
                                      [it.id]: { ...prev[it.id], requestedItemAmount: e.target.value },
                                    }))
                                  }
                                  className="rounded-lg border border-zinc-200 bg-white px-2 py-1 tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom undeclared items */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-bold">Đồ vật chưa khai báo trước (tùy chọn)</p>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomItems((prev) => [
                          ...prev,
                          { itemName: "", quantityClaimed: 1, damageDescription: "", requestedItemAmount: "" },
                        ])
                      }
                      className="text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer"
                    >
                      + Thêm dòng
                    </button>
                  </div>
                  {customItems.map((ci, idx) => (
                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="Tên đồ vật"
                        value={ci.itemName}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, itemName: e.target.value } : row))
                          )
                        }
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="SL"
                        value={ci.quantityClaimed}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, quantityClaimed: e.target.value } : row))
                          )
                        }
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <input
                        type="text"
                        placeholder="Mô tả hư hỏng"
                        value={ci.damageDescription}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, damageDescription: e.target.value } : row))
                          )
                        }
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Giá trị (VNĐ)"
                        value={ci.requestedItemAmount}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, requestedItemAmount: e.target.value } : row))
                          )
                        }
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  ))}
                </div>

                {/* Initial evidence */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2">
                  <p className="font-bold">Chứng cứ đính kèm (Ảnh / Video / Hóa đơn)</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <SelectDropdown
                      value={evidenceType}
                      onChange={(e) => setEvidenceType(e.target.value)}
                      className="min-w-[200px]"
                    >
                      {EVIDENCE_DOCUMENT_TYPES.map((dt) => (
                        <option key={dt.value} value={dt.value}>{dt.label}</option>
                      ))}
                    </SelectDropdown>
                    <input
                      type="file"
                      multiple
                      onChange={(e) => setEvidenceFiles(Array.from(e.target.files || []))}
                      className="text-zinc-700 dark:text-zinc-300"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-zinc-200 px-4 py-2 font-bold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-zinc-900 px-5 py-2 font-bold text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                  >
                    {submitting ? "Đang gửi..." : "Gửi yêu cầu"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Offset Consent Modal */}
      {consentModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && !consentSaving && setConsentModal(null)}
          >
            <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-6 text-[#0B1C30] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.10)] dark:border-zinc-800 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.60)] space-y-4 text-xs">
              <h3 className="text-base font-extrabold">
                {consentModal.consent ? "Xác nhận đồng ý cấn trừ" : "Từ chối cấn trừ (nhận chuyển khoản)"}
              </h3>
              {consentError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                  {consentError}
                </div>
              )}
              <form onSubmit={handleSubmitConsent} className="space-y-3">
                <label className="block">
                  <span className="font-bold">Ghi chú phản hồi (tùy chọn)</span>
                  <textarea
                    rows="3"
                    value={consentNote}
                    onChange={(e) => setConsentNote(e.target.value)}
                    placeholder="Nhập ghi chú xác nhận..."
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="font-bold">Biên bản đồng thuận đính kèm (tùy chọn)</span>
                  <input
                    type="file"
                    onChange={(e) => setConsentFiles(Array.from(e.target.files || []))}
                    className="mt-1 block text-zinc-700 dark:text-zinc-300"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConsentModal(null)}
                    className="rounded-xl border border-zinc-200 px-4 py-2 font-bold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={consentSaving}
                    className={`rounded-xl px-4 py-2 font-bold text-white disabled:opacity-50 cursor-pointer ${
                      consentModal.consent ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                    }`}
                  >
                    {consentSaving ? "Đang gửi..." : "Xác nhận"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
