import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  CircleDollarSign,
  Info,
  Layers,
  Plus,
  RefreshCw,
  ScrollText,
  X,
} from "lucide-react";
import apiClient from "../api/apiClient";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { unwrap } from "../services/api/apiResponse";
import { useManagerFacility } from "../context/ManagerFacilityContext";

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function ManagerPricingPage() {
  const { activeFacility, facilityId, loading: facilityLoading } = useManagerFacility();
  const [activeTab, setActiveTab] = useState("rates"); // "rates" | "fees" | "policies"

  const [unitTypes, setUnitTypes] = useState([]);
  const [priceRanges, setPriceRanges] = useState([]);
  const [rates, setRates] = useState([]);
  const [fees, setFees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [transferLimits, setTransferLimits] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [rateModal, setRateModal] = useState(null);
  const [savingRate, setSavingRate] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    catalogApi.getUnitTypes().then(
      (list) => setUnitTypes(Array.isArray(list) ? list : []),
      () => setUnitTypes([])
    );
  }, []);

  const loadData = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [rangesRes, ratesRes, feesRes, policiesRes, limitsRes] = await Promise.all([
        operationsApi.getPriceRanges({ PageSize: 100 }),
        apiClient
          .get(`/manager/facilities/${encodeURIComponent(facilityId)}/pricing/rates`, {
            params: { PageSize: 100 },
          })
          .then((r) => unwrap(r, "Không thể tải biểu giá cơ sở.")),
        apiClient
          .get("/manager/pricing/fees", { params: { PageSize: 100 } })
          .then((r) => unwrap(r, "Không thể tải biểu phí hệ thống.")),
        operationsApi.getPolicies({ PageSize: 100 }),
        operationsApi.getTransferLimits().catch(() => null),
      ]);
      setPriceRanges(rangesRes?.items || []);
      setRates(ratesRes?.items || []);
      setFees(feesRes?.items || []);
      setPolicies(policiesRes?.items || []);
      setTransferLimits(limitsRes);
    } catch (err) {
      setError(err?.message || "Không thể tải dữ liệu bảng giá cơ sở.");
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const priceRangeByUt = useMemo(() => {
    const map = new Map();
    for (const r of priceRanges) {
      if (!map.has(r.unitTypeId)) map.set(r.unitTypeId, r);
    }
    return map;
  }, [priceRanges]);

  async function handleSaveRate(e) {
    e.preventDefault();
    if (!rateModal || !facilityId) return;
    setModalError("");

    const monthlyRate = Number(rateModal.monthlyRate);
    const depositAmount = rateModal.depositAmount !== "" ? Number(rateModal.depositAmount) : undefined;
    const bookingFee = Number(rateModal.bookingFee || 0);
    if (!Number.isFinite(monthlyRate) || monthlyRate < 0) {
      setModalError("Giá thuê hàng tháng phải >= 0.");
      return;
    }
    if (rateModal.validTo && rateModal.validTo <= rateModal.validFrom) {
      setModalError("Ngày kết thúc (ValidTo) phải lớn hơn ngày bắt đầu (ValidFrom).");
      return;
    }

    setSavingRate(true);
    try {
      const res = await apiClient.put(
        `/manager/facilities/${encodeURIComponent(facilityId)}/pricing/rates`,
        {
          ...(rateModal.id ? { id: rateModal.id } : {}),
          facilityId: Number(facilityId),
          unitTypeId: Number(rateModal.unitTypeId),
          monthlyRate,
          ...(depositAmount !== undefined ? { depositAmount } : {}),
          bookingFee,
          validFrom: rateModal.validFrom,
          validTo: rateModal.validTo || null,
        }
      );
      unwrap(res, "Không thể lưu biểu giá cơ sở.");
      setRateModal(null);
      setNotice("Đã cập nhật biểu giá cơ sở thành công.");
      loadData();
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      const msg = err?.message || "Không thể lưu biểu giá cơ sở.";
      setModalError(
        err?.status === 422
          ? `Giá nằm ngoài khung quy định (422): ${msg}`
          : msg
      );
    } finally {
      setSavingRate(false);
    }
  }

  const modalRange = rateModal ? priceRangeByUt.get(Number(rateModal.unitTypeId)) : null;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Facility Pricing & Policies</h1>
            {activeFacility && (
              <span className="reference-pill">
                {activeFacility.code} — {activeFacility.name}
              </span>
            )}
          </div>
          <p className="reference-muted mt-0.5">
            Điều chỉnh biểu giá thuê cơ sở trong khung sàn–trần do Business Operations Manager quy định và tra cứu biểu phí/chính sách hiện hành.
          </p>
        </div>
        <div className="reference-toolbar-actions">
          {activeTab === "rates" && facilityId && (
            <button
              type="button"
              onClick={() => {
                setModalError("");
                setRateModal({
                  id: null,
                  unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                  monthlyRate: "",
                  depositAmount: "",
                  bookingFee: "0",
                  validFrom: todayIso(),
                  validTo: "",
                });
              }}
              className="reference-button-primary"
            >
              <Plus size={15} /> Thiết lập giá mới
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={loadData}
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

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        {[
          ["rates", "Biểu giá cơ sở & Khung sàn–trần", Layers],
          ["fees", "Biểu phí hệ thống (Chỉ đọc)", CircleDollarSign],
          ["policies", "Chính sách & Giới hạn chuyển kho (Chỉ đọc)", ScrollText],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer ${
              activeTab === id
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Facility Rates + PriceRange Read-only */}
      {activeTab === "rates" && (
        <div className="space-y-5">
          {/* Price Ranges Reference */}
          <section className="reference-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Info size={16} className="text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Khung giá sàn–trần hiện hành (Business Operations Manager quy định)
              </h2>
            </div>
            {loading ? (
              <p className="text-xs text-slate-400">Đang tải khung giá...</p>
            ) : priceRanges.length === 0 ? (
              <p className="text-xs text-slate-500">Chưa có khung giá sàn–trần nào được cấu hình.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {priceRanges.map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="font-bold text-slate-900">{pr.unitTypeName}</div>
                    <div className="font-mono text-[10px] text-slate-400 mb-1.5">{pr.unitTypeCode}</div>
                    <div className="font-semibold text-blue-700">
                      {moneyFmt.format(pr.minMonthlyRate)} – {moneyFmt.format(pr.maxMonthlyRate)}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Hiệu lực từ {pr.validFrom}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Facility Rates Table */}
          <section className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <div>
                <h2>Biểu giá đang áp dụng tại cơ sở</h2>
                <p className="reference-muted">
                  Manager có thể cập nhật giá thuê tháng trong khung [Min – Max] cho đúng cơ sở mình phụ trách.
                </p>
              </div>
              <span className="reference-pill">{rates.length} biểu giá</span>
            </div>

            <div className="reference-table-scroll">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th>Loại kho</th>
                    <th>Giá thuê / tháng</th>
                    <th>Khung cho phép</th>
                    <th>Tiền cọc</th>
                    <th>Phí đặt chỗ</th>
                    <th>Hiệu lực</th>
                    <th className="text-right pr-6">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                        Đang tải biểu giá cơ sở...
                      </td>
                    </tr>
                  ) : rates.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                        Cơ sở chưa có biểu giá nào. Nhấn &ldquo;Thiết lập giá mới&rdquo; để thêm.
                      </td>
                    </tr>
                  ) : (
                    rates.map((rate) => {
                      const range = priceRangeByUt.get(rate.unitTypeId);
                      return (
                        <tr key={rate.id}>
                          <td className="font-semibold text-slate-900">{rate.unitTypeName}</td>
                          <td className="font-bold text-blue-700">{moneyFmt.format(rate.monthlyRate)}</td>
                          <td className="text-xs text-slate-600">
                            {range
                              ? `${moneyFmt.format(range.minMonthlyRate)} – ${moneyFmt.format(range.maxMonthlyRate)}`
                              : "Chưa giới hạn"}
                          </td>
                          <td>{moneyFmt.format(rate.depositAmount)}</td>
                          <td>{moneyFmt.format(rate.bookingFee)}</td>
                          <td className="text-xs text-slate-600">
                            {rate.validFrom} → {rate.validTo || "∞"}
                          </td>
                          <td className="text-right pr-6">
                            <button
                              type="button"
                              onClick={() => {
                                setModalError("");
                                setRateModal({
                                  id: rate.id,
                                  unitTypeId: String(rate.unitTypeId),
                                  monthlyRate: String(rate.monthlyRate),
                                  depositAmount: String(rate.depositAmount),
                                  bookingFee: String(rate.bookingFee),
                                  validFrom: rate.validFrom || todayIso(),
                                  validTo: rate.validTo || "",
                                });
                              }}
                              className="reference-button-secondary !py-1 !px-2.5 !text-[11px]"
                            >
                              Điều chỉnh giá
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: System Fee Rules (Read-Only) */}
      {activeTab === "fees" && (
        <section className="reference-card reference-table-card">
          <div className="reference-card-heading">
            <div>
              <h2>Biểu phí Hệ thống (Chỉ đọc — Tra cứu tư vấn khách hàng)</h2>
              <p className="reference-muted">
                Biểu phí chuyển cơ sở, vệ sinh kho cũ, quá hạn, hư hỏng do Business Operations Manager quản lý.
              </p>
            </div>
            <span className="reference-pill">{fees.length} quy tắc</span>
          </div>

          <div className="reference-table-scroll">
            <table className="reference-table">
              <thead>
                <tr>
                  <th>Mã phí</th>
                  <th>Loại phí</th>
                  <th>Phạm vi</th>
                  <th>Cách tính</th>
                  <th>Giá trị</th>
                  <th>Hiệu lực</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                      Đang tải biểu phí...
                    </td>
                  </tr>
                ) : fees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                      Chưa có biểu phí nào.
                    </td>
                  </tr>
                ) : (
                  fees.map((fee) => (
                    <tr key={fee.id}>
                      <td className="font-mono text-xs font-bold text-slate-900">{fee.code}</td>
                      <td>
                        <span className="reference-pill !py-0.5 !px-2 !text-[10px] font-mono">
                          {fee.feeType}
                        </span>
                      </td>
                      <td className="text-xs text-slate-600">{fee.facilityName || "Toàn hệ thống"}</td>
                      <td className="font-mono text-xs">{fee.calculationMethod}</td>
                      <td className="font-bold text-slate-900">
                        {fee.calculationMethod === "percentage"
                          ? `${fee.ratePercent ?? 0}%`
                          : moneyFmt.format(fee.amount ?? 0)}
                      </td>
                      <td className="text-xs text-slate-600 whitespace-nowrap">
                        {fee.validFrom} → {fee.validTo || "∞"}
                      </td>
                      <td>
                        <span className={`reference-status ${fee.isActive ? "active" : "inactive"}`}>
                          {fee.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Policies & Transfer Limits (Read-Only) */}
      {activeTab === "policies" && (
        <div className="space-y-5">
          {transferLimits && (
            <section className="reference-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight size={16} className="text-blue-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Giới hạn Chuyển đổi kho hiện hành (Read-Only)
                  </h2>
                </div>
                <span className="reference-pill font-mono text-[10px]">{transferLimits.source}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block">Chuyển kho tối đa / HĐ</span>
                  <strong className="text-lg font-bold text-slate-900">
                    {transferLimits.maxTransfersPerAgreement} lần
                  </strong>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block">Đổi lịch tối đa</span>
                  <strong className="text-lg font-bold text-slate-900">
                    {transferLimits.maxTransferReschedules} lần
                  </strong>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block">Ngày trung chuyển tối đa</span>
                  <strong className="text-lg font-bold text-slate-900">
                    {transferLimits.maxTransferTransitDays} ngày
                  </strong>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block">Cutoff đổi lịch trước</span>
                  <strong className="text-lg font-bold text-slate-900">
                    {transferLimits.transferRescheduleCutoffHours} giờ
                  </strong>
                </div>
              </div>
            </section>
          )}

          <section className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <h2>Chính sách Thuê kho đang áp dụng (Policies — Chỉ đọc)</h2>
              <span className="reference-pill">{policies.length} phiên bản</span>
            </div>
            <div className="reference-table-scroll">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th>Loại chính sách</th>
                    <th>Phiên bản</th>
                    <th>Hiệu lực</th>
                    <th>Nội dung JSON</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-slate-400">
                        Chưa có chính sách nào.
                      </td>
                    </tr>
                  ) : (
                    policies.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <span className="reference-pill !py-0.5 !px-2 !text-[10px] font-mono">
                            {p.policyType}
                          </span>
                        </td>
                        <td className="font-mono font-bold text-slate-900">{p.version}</td>
                        <td className="text-xs text-slate-600 whitespace-nowrap">
                          {p.validFrom} → {p.validTo || "∞"}
                        </td>
                        <td>
                          <pre className="max-w-lg overflow-x-auto rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                            {p.content}
                          </pre>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Edit / Create Facility Rate */}
      {rateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {rateModal.id ? "Điều chỉnh Biểu giá Cơ sở" : "Thiết lập Biểu giá Cơ sở mới"}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeFacility?.code} — {activeFacility?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="reference-error mb-4">
                <AlertTriangle size={18} className="shrink-0" />
                <p>{modalError}</p>
              </div>
            )}

            <form onSubmit={handleSaveRate} className="space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Loại kho *</span>
                <select
                  required
                  value={rateModal.unitTypeId}
                  onChange={(e) => setRateModal({ ...rateModal, unitTypeId: e.target.value })}
                  className="reference-select"
                >
                  {unitTypes.map((ut) => (
                    <option key={ut.id} value={ut.id}>
                      {ut.code} — {ut.name}
                    </option>
                  ))}
                </select>
              </label>

              {modalRange ? (
                <div className="rounded-lg bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-blue-900">
                  Giá thuê phải nằm trong khung{" "}
                  <strong>
                    [{moneyFmt.format(modalRange.minMonthlyRate)} – {moneyFmt.format(modalRange.maxMonthlyRate)}]
                  </strong>{" "}
                  do Business Operations Manager quy định.
                </div>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs text-slate-600">
                  Loại kho này chưa có khung giá sàn–trần cụ thể.
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Giá tháng (VNĐ) *</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rateModal.monthlyRate}
                    onChange={(e) => setRateModal({ ...rateModal, monthlyRate: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Tiền cọc</span>
                  <input
                    type="number"
                    min="0"
                    value={rateModal.depositAmount}
                    onChange={(e) => setRateModal({ ...rateModal, depositAmount: e.target.value })}
                    className="reference-input"
                    placeholder="= Giá tháng"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Phí giữ chỗ</span>
                  <input
                    type="number"
                    min="0"
                    value={rateModal.bookingFee}
                    onChange={(e) => setRateModal({ ...rateModal, bookingFee: e.target.value })}
                    className="reference-input"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidFrom *</span>
                  <input
                    type="date"
                    required
                    value={rateModal.validFrom}
                    onChange={(e) => setRateModal({ ...rateModal, validFrom: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidTo (tùy chọn)</span>
                  <input
                    type="date"
                    value={rateModal.validTo}
                    onChange={(e) => setRateModal({ ...rateModal, validTo: e.target.value })}
                    className="reference-input"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRateModal(null)}
                  className="reference-button-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={savingRate} className="reference-button-primary">
                  {savingRate ? "Đang lưu..." : "Lưu biểu giá"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
