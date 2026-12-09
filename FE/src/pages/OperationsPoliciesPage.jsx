import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  History,
  Plus,
  RefreshCw,
  Save,
  ScrollText,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";

const POLICY_TYPES = [
  { value: "", label: "Tất cả loại chính sách" },
  { value: "rental_terms", label: "Điều khoản thuê (rental_terms)" },
  { value: "deposit", label: "Tiền cọc (deposit)" },
  { value: "renewal", label: "Gia hạn hợp đồng (renewal)" },
  { value: "cancellation", label: "Hủy đặt chỗ / hợp đồng (cancellation)" },
  { value: "unit_return", label: "Trả kho & nghiệm thu (unit_return)" },
  { value: "overdue", label: "Quá hạn & nhắc nợ (overdue)" },
  { value: "fee_waiver", label: "Miễn giảm phí (fee_waiver)" },
  { value: "transfer", label: "Chuyển đổi kho (transfer)" },
];

const POLICY_TEMPLATES = {
  rental_terms: JSON.stringify({ basic_cleaning_included: false, min_rental_months: 1 }, null, 2),
  deposit: JSON.stringify({ deposit_months: 1, refundable: true }, null, 2),
  renewal: JSON.stringify({ auto_renew_notice_days: 7, max_renewal_months: 12 }, null, 2),
  cancellation: JSON.stringify({ free_cancel_hours: 24, refund_percent: 100 }, null, 2),
  unit_return: JSON.stringify({ notice_days: 3, broom_swept_required: true }, null, 2),
  overdue: JSON.stringify({ grace_days: 3, late_fee_percent: 150, lock_pin_after_days: 1 }, null, 2),
  fee_waiver: JSON.stringify({ max_waiver_percent: 20, requires_operations_approval: true }, null, 2),
  transfer: JSON.stringify(
    {
      max_transfers_per_agreement: 2,
      max_transfer_reschedules: 2,
      max_transfer_transit_days: 7,
      transfer_reschedule_cutoff_hours: 24,
    },
    null,
    2
  ),
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const dateTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});

function formatDateTime(val) {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : dateTimeFmt.format(d);
}

export default function OperationsPoliciesPage() {
  // 1. Dynamic Transfer Limits state
  const [effectiveOn, setEffectiveOn] = useState(todayIso());
  const [transferLimits, setTransferLimits] = useState(null);
  const [limitsLoading, setLimitsLoading] = useState(true);
  const [limitsError, setLimitsError] = useState("");
  const [limitsNotice, setLimitsNotice] = useState("");
  const [savingLimits, setSavingLimits] = useState(false);

  const [limitsForm, setLimitsForm] = useState({
    maxTransfersPerAgreement: "2",
    maxTransferReschedules: "",
    maxTransferTransitDays: "",
    transferRescheduleCutoffHours: "",
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    notifyCustomers: false,
  });

  // 2. General Policies state
  const [policyFilters, setPolicyFilters] = useState({
    PolicyType: "",
    EffectiveOn: "",
    PageNumber: 1,
    PageSize: 20,
  });
  const [policiesData, setPoliciesData] = useState(null);
  const [policiesLoading, setPoliciesLoading] = useState(true);
  const [policiesError, setPoliciesError] = useState("");
  const [policiesNotice, setPoliciesNotice] = useState("");

  // Publish policy modal
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishForm, setPublishForm] = useState({
    policyType: "rental_terms",
    version: "",
    content: POLICY_TEMPLATES.rental_terms,
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    notifyCustomers: false,
  });

  const loadTransferLimits = useCallback(async (dateStr) => {
    setLimitsLoading(true);
    setLimitsError("");
    try {
      const data = await operationsApi.getTransferLimits(dateStr || undefined);
      setTransferLimits(data);
      setLimitsForm((prev) => ({
        ...prev,
        maxTransfersPerAgreement: String(data?.maxTransfersPerAgreement ?? 2),
        maxTransferReschedules: String(data?.maxTransferReschedules ?? ""),
        maxTransferTransitDays: String(data?.maxTransferTransitDays ?? ""),
        transferRescheduleCutoffHours: String(data?.transferRescheduleCutoffHours ?? ""),
      }));
    } catch (err) {
      setLimitsError(err?.message || "Không thể tải cấu hình giới hạn chuyển kho.");
    } finally {
      setLimitsLoading(false);
    }
  }, []);

  const loadPolicies = useCallback(async () => {
    setPoliciesLoading(true);
    setPoliciesError("");
    try {
      const data = await operationsApi.getPolicies(policyFilters);
      setPoliciesData(data);
    } catch (err) {
      setPoliciesError(err?.message || "Không thể tải danh sách chính sách thuê.");
    } finally {
      setPoliciesLoading(false);
    }
  }, [policyFilters]);

  useEffect(() => {
    loadTransferLimits(effectiveOn);
  }, [effectiveOn, loadTransferLimits]);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  async function handleSaveTransferLimits(e) {
    e.preventDefault();
    setLimitsError("");
    setLimitsNotice("");

    const maxTransfers = Number(limitsForm.maxTransfersPerAgreement);
    if (!Number.isInteger(maxTransfers) || maxTransfers < 0 || maxTransfers > 100) {
      setLimitsError("Số lần chuyển kho tối đa (maxTransfersPerAgreement) phải là số nguyên từ 0 đến 100.");
      return;
    }
    if (!limitsForm.reason.trim()) {
      setLimitsError("Vui lòng nhập lý do cập nhật (bắt buộc để ghi Audit Log).");
      return;
    }
    if (limitsForm.validTo && limitsForm.validFrom && limitsForm.validTo <= limitsForm.validFrom) {
      setLimitsError("Ngày kết thúc (ValidTo) phải lớn hơn ngày hiệu lực (ValidFrom).");
      return;
    }

    const payload = {
      maxTransfersPerAgreement: maxTransfers,
      ...(limitsForm.maxTransferReschedules !== ""
        ? { maxTransferReschedules: Number(limitsForm.maxTransferReschedules) }
        : {}),
      ...(limitsForm.maxTransferTransitDays !== ""
        ? { maxTransferTransitDays: Number(limitsForm.maxTransferTransitDays) }
        : {}),
      ...(limitsForm.transferRescheduleCutoffHours !== ""
        ? { transferRescheduleCutoffHours: Number(limitsForm.transferRescheduleCutoffHours) }
        : {}),
      ...(limitsForm.validFrom ? { validFrom: limitsForm.validFrom } : {}),
      ...(limitsForm.validTo ? { validTo: limitsForm.validTo } : {}),
      reason: limitsForm.reason.trim(),
      notifyCustomers: Boolean(limitsForm.notifyCustomers),
    };

    setSavingLimits(true);
    try {
      const updated = await operationsApi.upsertTransferLimits(payload);
      setTransferLimits(updated);
      setLimitsForm((prev) => ({
        ...prev,
        reason: "",
        validTo: "",
        maxTransfersPerAgreement: String(updated?.maxTransfersPerAgreement ?? maxTransfers),
        maxTransferReschedules: String(updated?.maxTransferReschedules ?? prev.maxTransferReschedules),
        maxTransferTransitDays: String(updated?.maxTransferTransitDays ?? prev.maxTransferTransitDays),
        transferRescheduleCutoffHours: String(
          updated?.transferRescheduleCutoffHours ?? prev.transferRescheduleCutoffHours
        ),
      }));
      setLimitsNotice("Đã cập nhật giới hạn chuyển kho thành công — áp dụng ngay toàn hệ thống.");
      loadPolicies();
      setTimeout(() => setLimitsNotice(""), 5000);
    } catch (err) {
      setLimitsError(err?.message || "Không thể lưu giới hạn chuyển kho.");
    } finally {
      setSavingLimits(false);
    }
  }

  async function handlePublishPolicy(e) {
    e.preventDefault();
    setPublishError("");
    if (!publishForm.version.trim()) {
      setPublishError("Vui lòng nhập mã phiên bản (vd: 2026.2).");
      return;
    }
    let parsedJson;
    try {
      parsedJson = JSON.parse(publishForm.content);
      if (!parsedJson || typeof parsedJson !== "object" || Array.isArray(parsedJson)) {
        setPublishError("Nội dung chính sách phải là JSON object hợp lệ (vd: { \"deposit_months\": 1 }).");
        return;
      }
    } catch {
      setPublishError("Nội dung JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp.");
      return;
    }

    if (publishForm.validTo && publishForm.validFrom && publishForm.validTo <= publishForm.validFrom) {
      setPublishError("Ngày hết hiệu lực (ValidTo) phải lớn hơn ngày bắt đầu (ValidFrom).");
      return;
    }

    setPublishing(true);
    try {
      await operationsApi.createPolicy({
        policyType: publishForm.policyType,
        version: publishForm.version.trim(),
        content: JSON.stringify(parsedJson),
        validFrom: publishForm.validFrom,
        validTo: publishForm.validTo || null,
        reason: publishForm.reason.trim() || null,
        notifyCustomers: Boolean(publishForm.notifyCustomers),
      });
      setShowPublishModal(false);
      setPublishForm({
        policyType: "rental_terms",
        version: "",
        content: POLICY_TEMPLATES.rental_terms,
        validFrom: todayIso(),
        validTo: "",
        reason: "",
        notifyCustomers: false,
      });
      setPoliciesNotice("Đã ban hành phiên bản chính sách mới thành công.");
      loadPolicies();
      if (publishForm.policyType === "transfer") {
        loadTransferLimits(effectiveOn);
      }
      setTimeout(() => setPoliciesNotice(""), 4500);
    } catch (err) {
      setPublishError(err?.message || "Không thể ban hành phiên bản chính sách mới.");
    } finally {
      setPublishing(false);
    }
  }

  const policies = policiesData?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Rental Policies & Transfer Limits</h1>
            <span className="reference-pill">SYS-OPS</span>
          </div>
          <p className="reference-muted mt-0.5">
            Quản lý giới hạn chuyển kho động và ban hành phiên bản chính sách thuê kho áp dụng toàn chuỗi.
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            type="button"
            onClick={() => {
              setPublishError("");
              setShowPublishModal(true);
            }}
            className="reference-button-primary"
          >
            <Plus size={15} /> Ban hành Policy mới
          </button>
          <button
            type="button"
            onClick={() => {
              loadTransferLimits(effectiveOn);
              loadPolicies();
            }}
            className="reference-refresh"
            title="Làm mới dữ liệu"
          >
            <RefreshCw size={15} className={limitsLoading || policiesLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* SECTION 1: Dynamic Transfer Limits */}
      <section className="reference-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <ArrowLeftRight size={19} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Cấu hình nhanh: Giới hạn chuyển đổi kho (Dynamic Transfer Limits)
                </h2>
                {transferLimits?.source && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                      transferLimits.source === "policy_version"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {transferLimits.source === "policy_version"
                      ? `DB Policy (${transferLimits.activeVersion || "active"})`
                      : "Mặc định RentalSettings (app_settings_default)"}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Chỉnh trực tiếp giới hạn chuyển kho không cần restart server. Đặt <strong>0</strong> để tạm ngưng tính năng chuyển kho toàn hệ thống.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span>Hiệu lực tại ngày:</span>
            <input
              type="date"
              value={effectiveOn}
              onChange={(e) => setEffectiveOn(e.target.value)}
              className="reference-input !w-auto !py-1.5 text-xs"
            />
          </label>
        </div>

        {limitsNotice && (
          <div role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{limitsNotice}</span>
          </div>
        )}
        {limitsError && (
          <div role="alert" className="reference-error">
            <AlertTriangle size={18} />
            <div>
              <strong>Lỗi cấu hình giới hạn chuyển kho</strong>
              <p>{limitsError}</p>
            </div>
          </div>
        )}

        {/* Current Active KPI Cards */}
        {transferLimits && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-blue-700">Chuyển kho tối đa / HĐ</span>
              <strong className="mt-1 block text-2xl font-bold text-slate-900">
                {transferLimits.maxTransfersPerAgreement}
                <span className="ml-1 text-xs font-normal text-slate-500">lần</span>
              </strong>
              <span className="text-[11px] text-slate-500">
                {transferLimits.maxTransfersPerAgreement === 0 ? "Đang tạm ngưng chuyển kho" : "Đang hoạt động"}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Đổi lịch tối đa</span>
              <strong className="mt-1 block text-2xl font-bold text-slate-900">
                {transferLimits.maxTransferReschedules}
                <span className="ml-1 text-xs font-normal text-slate-500">lần</span>
              </strong>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Ngày trung chuyển tối đa</span>
              <strong className="mt-1 block text-2xl font-bold text-slate-900">
                {transferLimits.maxTransferTransitDays}
                <span className="ml-1 text-xs font-normal text-slate-500">ngày</span>
              </strong>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Cutoff đổi lịch trước</span>
              <strong className="mt-1 block text-2xl font-bold text-slate-900">
                {transferLimits.transferRescheduleCutoffHours}
                <span className="ml-1 text-xs font-normal text-slate-500">giờ</span>
              </strong>
              <span className="text-[11px] text-slate-500">
                Hiệu lực: {transferLimits.validFrom || "Mặc định"} → {transferLimits.validTo || "Không giới hạn"}
              </span>
            </div>
          </div>
        )}

        {/* Update Form */}
        <form onSubmit={handleSaveTransferLimits} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Số lần chuyển tối đa / HĐ (0–100) <span className="text-rose-500">*</span>
              </span>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={limitsForm.maxTransfersPerAgreement}
                onChange={(e) => setLimitsForm({ ...limitsForm, maxTransfersPerAgreement: e.target.value })}
                className="reference-input"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Số lần đổi lịch (0–50)
              </span>
              <input
                type="number"
                min={0}
                max={50}
                value={limitsForm.maxTransferReschedules}
                onChange={(e) => setLimitsForm({ ...limitsForm, maxTransferReschedules: e.target.value })}
                className="reference-input"
                placeholder="Bỏ trống giữ nguyên"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Số ngày trung chuyển (0–90)
              </span>
              <input
                type="number"
                min={0}
                max={90}
                value={limitsForm.maxTransferTransitDays}
                onChange={(e) => setLimitsForm({ ...limitsForm, maxTransferTransitDays: e.target.value })}
                className="reference-input"
                placeholder="Bỏ trống giữ nguyên"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Giờ cutoff đổi lịch (0–168)
              </span>
              <input
                type="number"
                min={0}
                max={168}
                value={limitsForm.transferRescheduleCutoffHours}
                onChange={(e) => setLimitsForm({ ...limitsForm, transferRescheduleCutoffHours: e.target.value })}
                className="reference-input"
                placeholder="Bỏ trống giữ nguyên"
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">Ngày áp dụng (ValidFrom)</span>
              <input
                type="date"
                value={limitsForm.validFrom}
                onChange={(e) => setLimitsForm({ ...limitsForm, validFrom: e.target.value })}
                className="reference-input"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">Ngày kết thúc (ValidTo — tùy chọn)</span>
              <input
                type="date"
                value={limitsForm.validTo}
                onChange={(e) => setLimitsForm({ ...limitsForm, validTo: e.target.value })}
                className="reference-input"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Lý do cập nhật (Audit Log) <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                maxLength={255}
                required
                value={limitsForm.reason}
                onChange={(e) => setLimitsForm({ ...limitsForm, reason: e.target.value })}
                className="reference-input"
                placeholder="VD: Tăng giới hạn chuyển kho dịp cao điểm Q4..."
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={limitsForm.notifyCustomers}
                onChange={(e) => setLimitsForm({ ...limitsForm, notifyCustomers: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span>Gửi thông báo tới Khách hàng đang thuê (Manager & Staff luôn tự động nhận thông báo nội bộ)</span>
            </label>

            <button
              type="submit"
              disabled={savingLimits}
              className="reference-button-primary"
            >
              <Save size={14} />
              <span>{savingLimits ? "Đang lưu..." : "Lưu giới hạn chuyển kho"}</span>
            </button>
          </div>
        </form>

        {/* Versions & Audit History Split */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Lịch sử phiên bản Transfer Limits</span>
              <span className="text-[11px] text-slate-500">{transferLimits?.versions?.length || 0} bản</span>
            </div>
            <div className="overflow-x-auto max-h-60">
              <table className="reference-table text-xs">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Hiệu lực</th>
                    <th>Max / Resched / Transit / Cutoff</th>
                    <th>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {!transferLimits?.versions?.length ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        Chưa có phiên bản policy `transfer` trong DB (đang dùng mặc định RentalSettings).
                      </td>
                    </tr>
                  ) : (
                    transferLimits.versions.map((v) => (
                      <tr key={v.id}>
                        <td className="font-mono font-semibold text-slate-900">{v.version}</td>
                        <td className="whitespace-nowrap text-slate-600">
                          {v.validFrom} → {v.validTo || "∞"}
                        </td>
                        <td className="font-mono text-slate-700">
                          {v.maxTransfersPerAgreement} / {v.maxTransferReschedules} / {v.maxTransferTransitDays}d / {v.transferRescheduleCutoffHours}h
                        </td>
                        <td className="text-slate-500 max-w-[180px] truncate" title={v.reason || ""}>
                          {v.reason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <History size={13} /> Lịch sử kiểm toán (Audit History)
              </span>
              <span className="text-[11px] text-slate-500">{transferLimits?.auditHistory?.length || 0} log</span>
            </div>
            <div className="overflow-x-auto max-h-60">
              <table className="reference-table text-xs">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện</th>
                    <th>Hành động</th>
                    <th>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {!transferLimits?.auditHistory?.length ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        Chưa có bản ghi kiểm toán thay đổi giới hạn chuyển kho.
                      </td>
                    </tr>
                  ) : (
                    transferLimits.auditHistory.map((log) => (
                      <tr key={log.auditLogId}>
                        <td className="whitespace-nowrap text-slate-600">{formatDateTime(log.occurredAt)}</td>
                        <td className="font-mono text-slate-800">{log.actorEmail || `#${log.actorUserId ?? "—"}`}</td>
                        <td>
                          <span className="reference-pill !py-0.5 !px-2 !text-[10px]">{log.action}</span>
                        </td>
                        <td className="text-slate-600 max-w-[180px] truncate" title={log.reason || ""}>
                          {log.reason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: General Rental Policies */}
      <section className="reference-card reference-table-card">
        <div className="reference-card-heading">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <ScrollText size={18} />
            </span>
            <div>
              <h2>Danh mục Phiên bản Chính sách Thuê (Policy Versions)</h2>
              <p className="reference-muted">
                Quản lý tập trung 8 nhóm chính sách: điều khoản, tiền cọc, gia hạn, hủy, trả kho, quá hạn, miễn giảm & chuyển kho.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={policyFilters.PolicyType}
              onChange={(e) => setPolicyFilters({ ...policyFilters, PolicyType: e.target.value, PageNumber: 1 })}
              className="reference-select !w-auto !py-1.5 text-xs"
            >
              {POLICY_TYPES.map((pt) => (
                <option key={pt.value} value={pt.value}>
                  {pt.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={policyFilters.EffectiveOn}
              onChange={(e) => setPolicyFilters({ ...policyFilters, EffectiveOn: e.target.value, PageNumber: 1 })}
              className="reference-input !w-auto !py-1.5 text-xs"
              title="Lọc chính sách đang hiệu lực tại ngày"
            />
            {(policyFilters.PolicyType || policyFilters.EffectiveOn) && (
              <button
                type="button"
                onClick={() => setPolicyFilters({ PolicyType: "", EffectiveOn: "", PageNumber: 1, PageSize: 20 })}
                className="reference-button-secondary !py-1.5 !px-3 !text-xs"
              >
                Xóa lọc
              </button>
            )}
          </div>
        </div>

        {policiesNotice && (
          <div role="status" className="mx-5 mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{policiesNotice}</span>
          </div>
        )}
        {policiesError && (
          <div role="alert" className="reference-error mx-5 mb-3">
            <AlertTriangle size={18} />
            <p>{policiesError}</p>
          </div>
        )}

        <div className="reference-table-scroll">
          <table className="reference-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Loại chính sách</th>
                <th>Phiên bản</th>
                <th>Hiệu lực</th>
                <th>Nội dung JSON</th>
                <th>Ngày tạo</th>
              </tr>
            </thead>
            <tbody>
              {policiesLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Đang tải danh sách chính sách...
                  </td>
                </tr>
              ) : policies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Chưa có phiên bản chính sách nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                policies.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs text-slate-500">#{p.id}</td>
                    <td>
                      <span className="reference-pill !py-0.5 !px-2.5 !text-[11px] font-mono">
                        {p.policyType}
                      </span>
                    </td>
                    <td className="font-mono font-bold text-slate-900">{p.version}</td>
                    <td className="whitespace-nowrap text-xs text-slate-700">
                      {p.validFrom} → {p.validTo || "Không giới hạn"}
                    </td>
                    <td>
                      <pre className="max-w-md overflow-x-auto rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                        {p.content}
                      </pre>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(p.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Publish New Policy Version */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Ban hành Phiên bản Chính sách mới</h3>
                <p className="text-xs text-slate-500">POST /api/v1/operations/policies</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {publishError && (
              <div role="alert" className="reference-error mb-4">
                <AlertTriangle size={18} />
                <p>{publishError}</p>
              </div>
            )}

            <form onSubmit={handlePublishPolicy} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Loại chính sách <span className="text-rose-500">*</span>
                  </span>
                  <select
                    value={publishForm.policyType}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      setPublishForm({
                        ...publishForm,
                        policyType: nextType,
                        content: POLICY_TEMPLATES[nextType] || "{}",
                      });
                    }}
                    className="reference-select"
                  >
                    {POLICY_TYPES.filter((pt) => pt.value).map((pt) => (
                      <option key={pt.value} value={pt.value}>
                        {pt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Mã phiên bản (Version) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    value={publishForm.version}
                    onChange={(e) => setPublishForm({ ...publishForm, version: e.target.value })}
                    className="reference-input font-mono"
                    placeholder="VD: 2026.2"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngày hiệu lực (ValidFrom) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={publishForm.validFrom}
                    onChange={(e) => setPublishForm({ ...publishForm, validFrom: e.target.value })}
                    className="reference-input"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngày kết thúc (ValidTo — tùy chọn)
                  </span>
                  <input
                    type="date"
                    value={publishForm.validTo}
                    onChange={(e) => setPublishForm({ ...publishForm, validTo: e.target.value })}
                    className="reference-input"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Nội dung JSON (Content) <span className="text-rose-500">*</span>
                </span>
                <textarea
                  rows={6}
                  required
                  value={publishForm.content}
                  onChange={(e) => setPublishForm({ ...publishForm, content: e.target.value })}
                  className="reference-input !h-auto py-2 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Lý do ban hành (tùy chọn)</span>
                <input
                  type="text"
                  maxLength={255}
                  value={publishForm.reason}
                  onChange={(e) => setPublishForm({ ...publishForm, reason: e.target.value })}
                  className="reference-input"
                  placeholder="Mô tả ngắn thay đổi của phiên bản mới..."
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishForm.notifyCustomers}
                  onChange={(e) => setPublishForm({ ...publishForm, notifyCustomers: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>Thông báo cho Khách hàng (tùy chọn — chỉ tick khi cần gửi tới khách; Manager &amp; Staff luôn tự động nhận thông báo nội bộ)</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="reference-button-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={publishing} className="reference-button-primary">
                  {publishing ? "Đang ban hành..." : "Ban hành Policy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
