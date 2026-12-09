import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  History,
  Package,
  Paperclip,
  ShieldCheck,
} from "lucide-react";

export const CLAIM_STATUS_META = {
  submitted: { label: "Mới gửi (submitted)", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  evidence_gathering: { label: "Thu thập chứng cứ", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  under_assessment: { label: "Đang đánh giá", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  awaiting_final_approval: { label: "Chờ Operations duyệt cuối", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  escalated: { label: "Chuyển cấp xử lý", cls: "bg-purple-50 text-purple-800 border-purple-200" },
  approved: { label: "Đã duyệt cuối (chờ chi)", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  rejected: { label: "Từ chối", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  partially_settled: { label: "Đã chi trả một phần", cls: "bg-teal-50 text-teal-800 border-teal-200" },
  settled: { label: "Đã quyết toán xong", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  withdrawn: { label: "Khách đã rút đơn", cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

export const OFFSET_CONSENT_META = {
  none: { label: "Không đề xuất cấn trừ", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  pending_customer_consent: { label: "Chờ khách đồng thuận cấn trừ", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  consented: { label: "Khách đã đồng ý cấn trừ", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  declined: { label: "Khách từ chối cấn trừ", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const LIABILITY_LABELS = {
  under_investigation: "Đang xác minh nguyên nhân",
  facility_fault: "Lỗi từ phía cơ sở kho (facility_fault)",
  shared_fault: "Lỗi hỗn hợp hai bên (shared_fault)",
  customer_fault: "Lỗi từ phía khách hàng (customer_fault)",
  third_party_or_external: "Bên thứ ba / Bất khả kháng",
  inconclusive: "Chưa đủ căn cứ kết luận",
};

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dtFmt = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});

export function formatMoneyOrEmpty(val) {
  if (val == null || val === "") return "Chưa nhập";
  return moneyFmt.format(Number(val));
}

export function formatClaimDateTime(val) {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : dtFmt.format(d);
}

/**
 * Shared read-only Compensation Claim detail presentation.
 * Strictly displays the 4 financial figures separately (never auto-computes formulas — G3-POLICY-01).
 */
export default function CompensationClaimDetailView({ detail, auditTrail = [] }) {
  const [showSnapshot, setShowSnapshot] = useState(false);
  const [expandedAuditId, setExpandedAuditId] = useState(null);

  if (!detail) return null;

  const stMeta = CLAIM_STATUS_META[detail.status] || {
    label: detail.status,
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  };
  const consentMeta = OFFSET_CONSENT_META[detail.offsetConsentStatus] || {
    label: detail.offsetConsentStatus || "none",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  };

  const timeline = auditTrail.length > 0 ? auditTrail : detail.auditTrail || [];

  let parsedSnapshot = null;
  if (showSnapshot && detail.storedItemsSnapshotJson) {
    try {
      parsedSnapshot = JSON.stringify(JSON.parse(detail.storedItemsSnapshotJson), null, 2);
    } catch {
      parsedSnapshot = detail.storedItemsSnapshotJson;
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Metadata */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {detail.claimNo}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${stMeta.cls}`}>
                {stMeta.label}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${consentMeta.cls}`}>
                {consentMeta.label}
              </span>
              {detail.hasUnverifiedItems && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                  <AlertTriangle size={11} />
                  Có {detail.unverifiedItemsCount} món chưa xác minh (tham khảo)
                </span>
              )}
            </div>
            <h3 className="mt-2 text-base font-bold text-slate-900">{detail.title}</h3>
          </div>
          <div className="text-right text-[11px] text-slate-500">
            <div>Tạo lúc: {formatClaimDateTime(detail.createdAt)}</div>
            <div>Cập nhật: {formatClaimDateTime(detail.updatedAt)}</div>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs pt-2 border-t border-slate-200/70">
          <div>
            <span className="text-slate-400 block text-[10px] font-bold uppercase">Cơ sở &amp; Ô kho</span>
            <strong className="text-slate-800">
              {detail.facilityName || `Facility #${detail.facilityId}`}
              {detail.unitCode ? ` • Ô ${detail.unitCode}` : ""}
            </strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px] font-bold uppercase">Khách hàng</span>
            <strong className="text-slate-800">
              {detail.customerName || `Customer #${detail.customerId}`}
            </strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px] font-bold uppercase">Hợp đồng &amp; Ticket</span>
            <strong className="font-mono text-slate-800">
              {detail.agreementNo || `#${detail.agreementId}`}
              {detail.ticketNo ? ` / ${detail.ticketNo}` : ""}
            </strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px] font-bold uppercase">Thời điểm sự cố</span>
            <strong className="text-slate-800">{formatClaimDateTime(detail.incidentOccurredAt)}</strong>
          </div>
        </div>
      </div>

      {/* 4 Strictly Separated Financial Figures (G3-POLICY-01: NO auto-formula!) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            1. Khách hàng yêu cầu
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-slate-900">
            {formatMoneyOrEmpty(detail.requestedAmount)}
          </strong>
          <span className="text-[11px] text-slate-400">Số tiền khách tự kê khai (tùy chọn)</span>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            2. Mức đánh giá thủ công
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-indigo-950">
            {formatMoneyOrEmpty(detail.assessedAmount)}
          </strong>
          <span className="text-[11px] text-indigo-700">
            {detail.assessedByName ? `Bởi ${detail.assessedByName}` : "Chưa có đánh giá Manager"}
          </span>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
            3. Cấn trừ công nợ
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-amber-950">
            {detail.offsetAmount != null
              ? moneyFmt.format(detail.offsetAmount)
              : detail.offsetProposedAmount != null
              ? `${moneyFmt.format(detail.offsetProposedAmount)} (đề xuất)`
              : "0 đ"}
          </strong>
          <span className="text-[11px] text-amber-800">
            {detail.offsetTargetInvoiceNo
              ? `HĐơn: ${detail.offsetTargetInvoiceNo}`
              : detail.offsetTargetInvoiceId
              ? `Invoice #${detail.offsetTargetInvoiceId}`
              : "Không gắn hóa đơn"}
          </span>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
            4. Chi trả thực tế (Tiền mặt/CK)
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-emerald-950">
            {detail.cashPayoutAmount != null ? moneyFmt.format(detail.cashPayoutAmount) : "Chưa chi"}
          </strong>
          <span className="text-[11px] text-emerald-800 truncate block" title={detail.payoutReference || ""}>
            {detail.payoutReference ? `UNC: ${detail.payoutReference}` : "Tách biệt hoàn toàn khỏi Refunds"}
          </span>
        </div>
      </div>

      {/* Incident Description + Staff Field Report + Manager Assessment + Final Decision */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
          <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <FileText size={14} className="text-blue-600" />
            Mô tả sự cố &amp; Biên bản hiện trường (Staff)
          </h4>
          <div>
            <span className="font-semibold text-slate-700 block">Khách hàng trình bày:</span>
            <p className="mt-0.5 text-slate-600 whitespace-pre-wrap leading-relaxed">
              {detail.incidentDescription || "—"}
            </p>
          </div>
          <div className="border-t border-slate-100 pt-2.5">
            <span className="font-semibold text-slate-700 block">
              Biên bản hiện trường Staff{" "}
              {detail.incidentReportedByName ? `(${detail.incidentReportedByName})` : ""}:
            </span>
            {detail.incidentReportSummary ? (
              <div className="mt-1 space-y-1 text-slate-600">
                <p className="font-semibold text-slate-900">{detail.incidentReportSummary}</p>
                {detail.incidentReportDetails && (
                  <p className="whitespace-pre-wrap">{detail.incidentReportDetails}</p>
                )}
                <p className="text-[11px] text-slate-400">
                  Ghi nhận: {formatClaimDateTime(detail.incidentObservedAt || detail.incidentReportedAt)}
                  {detail.incidentInspectionId ? ` • Biên bản kiểm tra #${detail.incidentInspectionId}` : ""}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-slate-400 italic">Staff chưa lập biên bản hiện trường.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
          <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-indigo-600" />
            Đánh giá Manager &amp; Quyết định Operations
          </h4>
          <div>
            <span className="font-semibold text-slate-700 block">Kết luận trách nhiệm &amp; nguyên nhân:</span>
            {detail.rootCauseSummary || detail.liabilityFinding ? (
              <div className="mt-1 space-y-1 text-slate-600">
                <span className="inline-block rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800 border border-indigo-200">
                  {LIABILITY_LABELS[detail.liabilityFinding] || detail.liabilityFinding || "—"}
                </span>
                {detail.rootCauseSummary && <p className="text-slate-900 font-medium">{detail.rootCauseSummary}</p>}
                {detail.assessmentNotes && <p className="text-slate-600">{detail.assessmentNotes}</p>}
                <p className="text-[11px] text-slate-400">
                  Đánh giá bởi: {detail.assessedByName || "—"} • {formatClaimDateTime(detail.assessedAt)}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-slate-400 italic">Chưa có đánh giá của Facility Manager.</p>
            )}
          </div>

          {detail.offsetConsentNote && (
            <div className="border-t border-slate-100 pt-2">
              <span className="font-semibold text-slate-700">Phản hồi cấn trừ của khách:</span>{" "}
              <span className="text-slate-600">{detail.offsetConsentNote}</span>
              <span className="block text-[11px] text-slate-400">
                Lúc: {formatClaimDateTime(detail.offsetConsentedAt)}
              </span>
            </div>
          )}

          {detail.finalDecisionAt && (
            <div className="border-t border-slate-100 pt-2">
              <span className="font-semibold text-slate-700">
                Quyết định cuối ({detail.finalDecisionRole || "Operations"}):
              </span>{" "}
              <span className="text-slate-600">{detail.finalDecisionNote || "—"}</span>
              <span className="block text-[11px] text-slate-400">
                Lúc: {formatClaimDateTime(detail.finalDecisionAt)}
              </span>
            </div>
          )}

          {detail.payoutPaidAt && (
            <div className="border-t border-slate-100 pt-2">
              <span className="font-semibold text-emerald-800 flex items-center gap-1">
                <CheckCircle2 size={13} /> Chứng từ chi trả / quyết toán:
              </span>
              <div className="mt-1 text-slate-600 space-y-0.5">
                <div>Mã GD / UNC: <strong className="font-mono">{detail.payoutReference || "—"}</strong></div>
                <div>Thời điểm chi: {formatClaimDateTime(detail.payoutPaidAt)}</div>
                {detail.proofDocumentUrl && (
                  <a
                    href={detail.proofDocumentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                  >
                    Xem chứng từ quyết toán <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          )}

          {detail.withdrawnAt && (
            <div className="border-t border-slate-100 pt-2 text-slate-500">
              <strong>Khách rút đơn lúc {formatClaimDateTime(detail.withdrawnAt)}:</strong>{" "}
              {detail.withdrawReason || "Không ghi lý do"}
            </div>
          )}
        </div>
      </div>

      {/* Claimed Items + Stored Items Snapshot Viewer */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2.5 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Package size={14} className="text-blue-600" />
            <span>Hàng hóa bị ảnh hưởng ({detail.items?.length || 0} dòng)</span>
          </div>
          {detail.storedItemsSnapshotJson && (
            <button
              type="button"
              onClick={() => setShowSnapshot((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span>{showSnapshot ? "Ẩn Snapshot kho đồ" : "Xem Snapshot kho đồ lúc nộp đơn"}</span>
              {showSnapshot ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
        </div>

        {showSnapshot && parsedSnapshot && (
          <div className="border-b border-slate-200 bg-slate-900 p-3">
            <pre className="max-h-56 overflow-auto font-mono text-[11px] text-emerald-300">
              {parsedSnapshot}
            </pre>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-500">
                <th className="px-3 py-2">Tên hàng hóa</th>
                <th className="px-3 py-2">Nguồn</th>
                <th className="px-3 py-2">Trạng thái xác minh</th>
                <th className="px-3 py-2 text-right">SL</th>
                <th className="px-3 py-2 text-right">Giá trị khai báo</th>
                <th className="px-3 py-2 text-right">Khách đề xuất</th>
                <th className="px-3 py-2">Mô tả thiệt hại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!detail.items?.length ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Không có dòng hàng hóa chi tiết.
                  </td>
                </tr>
              ) : (
                detail.items.map((item) => {
                  const isVerified =
                    String(item.verificationStatusSnapshot || "").toLowerCase() === "verified";
                  return (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {item.itemNameSnapshot}
                        {item.categorySnapshot && (
                          <span className="ml-1.5 text-[10px] text-slate-400">({item.categorySnapshot})</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{item.itemSource}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                            isVerified
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {isVerified ? "Đã xác minh (verified)" : item.verificationStatusSnapshot || "unverified"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{item.quantityClaimed}</td>
                      <td className="px-3 py-2 text-right text-slate-600">
                        {item.declaredEstimatedValueSnapshot != null
                          ? moneyFmt.format(item.declaredEstimatedValueSnapshot)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">
                        {item.requestedItemAmount != null
                          ? moneyFmt.format(item.requestedItemAmount)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{item.damageDescription || "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Evidences */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-800">
          <Paperclip size={14} className="text-blue-600" />
          <span>Chứng cứ &amp; Tài liệu đính kèm ({detail.evidences?.length || 0})</span>
        </div>
        {!detail.evidences?.length ? (
          <p className="py-5 text-center text-xs text-slate-400">Chưa có chứng cứ đính kèm.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {detail.evidences.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {ev.documentType}
                    </span>
                    <strong className="text-slate-900">{ev.title}</strong>
                    <span className="text-[11px] text-slate-400">({ev.fileName})</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Bởi {ev.uploadedByName || `User #${ev.uploadedBy}`} ({ev.uploadedByRole}) •{" "}
                    {formatClaimDateTime(ev.createdAt)}
                    {ev.description ? ` — ${ev.description}` : ""}
                  </div>
                </div>
                <a
                  href={ev.objectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                >
                  Mở tệp <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Trail Timeline */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800">
          <span className="inline-flex items-center gap-2">
            <History size={14} className="text-slate-600" />
            Nhật ký kiểm toán hồ sơ (Audit Trail)
          </span>
          <span className="text-[11px] font-normal text-slate-500">{timeline.length} sự kiện</span>
        </div>
        {timeline.length === 0 ? (
          <p className="py-5 text-center text-xs text-slate-400">Chưa có bản ghi kiểm toán.</p>
        ) : (
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {timeline.map((log) => {
              const isOpen = expandedAuditId === log.auditLogId;
              return (
                <div key={log.auditLogId} className="px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold rounded bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5">
                        {log.action}
                      </span>
                      <strong className="text-slate-800">{log.actorName || `User #${log.actorUserId ?? "System"}`}</strong>
                      <span className="text-[11px] text-slate-400">({log.actorRole || "system"})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">{formatClaimDateTime(log.occurredAt)}</span>
                      {(log.oldValuesJson || log.newValuesJson) && (
                        <button
                          type="button"
                          onClick={() => setExpandedAuditId(isOpen ? null : log.auditLogId)}
                          className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          {isOpen ? "Ẩn JSON" : "Chi tiết"}
                        </button>
                      )}
                    </div>
                  </div>
                  {isOpen && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {log.oldValuesJson && (
                        <pre className="rounded bg-slate-50 border border-slate-200 p-2 font-mono text-[10px] text-slate-600 overflow-auto max-h-36">
                          OLD: {log.oldValuesJson}
                        </pre>
                      )}
                      {log.newValuesJson && (
                        <pre className="rounded bg-slate-50 border border-slate-200 p-2 font-mono text-[10px] text-slate-800 overflow-auto max-h-36">
                          NEW: {log.newValuesJson}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
