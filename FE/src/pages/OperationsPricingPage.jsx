import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  CircleDollarSign,
  History,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const dateTimeFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const formatDateTime = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : dateTimeFmt.format(d);
};
const todayIso = () => new Date().toISOString().slice(0, 10);

const FEE_TYPES = [
  { value: "late_fee", label: "Phí trễ hạn (late_fee)" },
  { value: "damage_fee", label: "Phí hư hỏng (damage_fee)" },
  { value: "lost_key_fee", label: "Phí mất chìa/khóa (lost_key_fee)" },
  { value: "maintenance_fee", label: "Phí bảo trì (maintenance_fee)" },
  { value: "other", label: "Phí khác (other)" },
];

const CALC_METHODS = [
  { value: "flat", label: "Cố định (flat)" },
  { value: "percentage", label: "Phần trăm (percentage)" },
  { value: "per_day", label: "Theo ngày (per_day)" },
];

export default function OperationsPricingPage() {
  const [activeTab, setActiveTab] = useState("ranges"); // "ranges" | "rates" | "fees"
  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Tab 1: Price Ranges
  const [ranges, setRanges] = useState([]);
  const [rangesLoading, setRangesLoading] = useState(true);
  const [rangeFilterUt, setRangeFilterUt] = useState("");
  const [rangeModal, setRangeModal] = useState(null);
  const [savingRange, setSavingRange] = useState(false);

  // Tab 2: Facility Rates + Bulk Sync
  const [rates, setRates] = useState([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [rateFilterFacility, setRateFilterFacility] = useState("");
  const [rateFilterUt, setRateFilterUt] = useState("");
  const [rateModal, setRateModal] = useState(null);
  const [savingRate, setSavingRate] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkFacilityId, setBulkFacilityId] = useState("");
  const [bulkValidFrom, setBulkValidFrom] = useState(todayIso());
  const [bulkValidTo, setBulkValidTo] = useState("");
  const [bulkRows, setBulkRows] = useState([]);
  const [savingBulk, setSavingBulk] = useState(false);

  // Tab 3: Fee Rules + Transfer Processing Fee + Old-Unit Cleaning Fees
  const [transferFeeOverview, setTransferFeeOverview] = useState(null);
  const [feesList, setFeesList] = useState([]);
  const [feesLoading, setFeesLoading] = useState(true);
  const [processingForm, setProcessingForm] = useState({
    amount: "150000",
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    isActive: true,
  });
  const [savingProcessing, setSavingProcessing] = useState(false);

  const [cleaningForm, setCleaningForm] = useState({
    unitTypeId: "",
    amount: "0",
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    isActive: true,
  });
  const [savingCleaning, setSavingCleaning] = useState(false);

  const [feeModal, setFeeModal] = useState(null);
  const [savingFee, setSavingFee] = useState(false);

  // Load reference facilities & unit types
  useEffect(() => {
    Promise.all([
      operationsApi.getFacilities({ PageSize: 100 }).catch(() => ({ items: [] })),
      catalogApi.getUnitTypes().catch(() => []),
    ]).then(([facRes, utList]) => {
      const facs = facRes?.items || [];
      const uts = Array.isArray(utList) ? utList : [];
      setFacilities(facs);
      setUnitTypes(uts);
      if (uts.length > 0) {
        setCleaningForm((prev) => (prev.unitTypeId ? prev : { ...prev, unitTypeId: String(uts[0].id) }));
      }
      if (facs.length > 0) {
        setBulkFacilityId((prev) => prev || String(facs[0].id));
      }
    });
  }, []);

  const showSuccess = (msg) => {
    setError("");
    setNotice(msg);
    setTimeout(() => setNotice(""), 4500);
  };

  // Load Tab 1: Price Ranges
  const loadRanges = useCallback(async () => {
    setRangesLoading(true);
    try {
      const res = await operationsApi.getPriceRanges({
        UnitTypeId: rangeFilterUt || undefined,
        PageSize: 100,
      });
      setRanges(res?.items || []);
    } catch (err) {
      setError(err?.message || "Không thể tải khung giá sàn–trần.");
    } finally {
      setRangesLoading(false);
    }
  }, [rangeFilterUt]);

  // Load Tab 2: Facility Rates
  const loadRates = useCallback(async () => {
    setRatesLoading(true);
    try {
      const res = await operationsApi.getRates({
        FacilityId: rateFilterFacility || undefined,
        UnitTypeId: rateFilterUt || undefined,
        PageSize: 100,
      });
      setRates(res?.items || []);
    } catch (err) {
      setError(err?.message || "Không thể tải biểu giá theo cơ sở.");
    } finally {
      setRatesLoading(false);
    }
  }, [rateFilterFacility, rateFilterUt]);

  // Load Tab 3: Fees & Transfer/Cleaning overview
  const loadFees = useCallback(async () => {
    setFeesLoading(true);
    try {
      const [tfRes, feeRes] = await Promise.all([
        operationsApi.getTransferFeeOverview(),
        operationsApi.getFees({ PageSize: 100 }),
      ]);
      setTransferFeeOverview(tfRes);
      setFeesList(feeRes?.items || []);
      const activeProc = (tfRes?.processingFees || []).find((f) => f.isActive) || tfRes?.processingFees?.[0];
      if (activeProc && activeProc.amount != null) {
        setProcessingForm((prev) => ({ ...prev, amount: String(activeProc.amount) }));
      }
    } catch (err) {
      setError(err?.message || "Không thể tải biểu phí hệ thống.");
    } finally {
      setFeesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRanges();
  }, [loadRanges]);

  useEffect(() => {
    if (activeTab === "rates") loadRates();
  }, [activeTab, loadRates]);

  useEffect(() => {
    if (activeTab === "fees") loadFees();
  }, [activeTab, loadFees]);

  // Map UnitTypeId -> active PriceRange for quick hint on Rates tab
  const priceRangeByUt = useMemo(() => {
    const map = new Map();
    for (const r of ranges) {
      if (!map.has(r.unitTypeId)) map.set(r.unitTypeId, r);
    }
    return map;
  }, [ranges]);

  // --- Handlers: Price Range ---
  async function handleSaveRange(e) {
    e.preventDefault();
    if (!rangeModal) return;
    const min = Number(rangeModal.minMonthlyRate);
    const max = Number(rangeModal.maxMonthlyRate);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) {
      setError("Giá trần (MaxMonthlyRate) phải lớn hơn hoặc bằng Giá sàn (MinMonthlyRate >= 0).");
      return;
    }
    if (rangeModal.validTo && rangeModal.validTo <= rangeModal.validFrom) {
      setError("Ngày kết thúc (ValidTo) phải lớn hơn ngày bắt đầu (ValidFrom).");
      return;
    }
    setSavingRange(true);
    setError("");
    try {
      await operationsApi.upsertPriceRange({
        ...(rangeModal.id ? { id: rangeModal.id } : {}),
        unitTypeId: Number(rangeModal.unitTypeId),
        minMonthlyRate: min,
        maxMonthlyRate: max,
        validFrom: rangeModal.validFrom,
        validTo: rangeModal.validTo || null,
        reason: rangeModal.reason?.trim() || null,
      });
      setRangeModal(null);
      showSuccess("Đã lưu khung giá sàn–trần thành công.");
      loadRanges();
    } catch (err) {
      setError(err?.message || "Không thể lưu khung giá.");
    } finally {
      setSavingRange(false);
    }
  }

  // --- Handlers: Facility Rate ---
  async function handleSaveRate(e) {
    e.preventDefault();
    if (!rateModal) return;
    const monthly = Number(rateModal.monthlyRate);
    const deposit = rateModal.depositAmount !== "" ? Number(rateModal.depositAmount) : undefined;
    const booking = Number(rateModal.bookingFee || 0);
    if (!Number.isFinite(monthly) || monthly < 0) {
      setError("Giá thuê tháng phải >= 0.");
      return;
    }
    setSavingRate(true);
    setError("");
    try {
      await operationsApi.upsertRate({
        ...(rateModal.id ? { id: rateModal.id } : {}),
        facilityId: Number(rateModal.facilityId),
        unitTypeId: Number(rateModal.unitTypeId),
        monthlyRate: monthly,
        ...(deposit !== undefined ? { depositAmount: deposit } : {}),
        bookingFee: booking,
        validFrom: rateModal.validFrom,
        validTo: rateModal.validTo || null,
      });
      setRateModal(null);
      showSuccess("Đã lưu biểu giá cơ sở thành công.");
      loadRates();
    } catch (err) {
      setError(err?.message || "Không thể lưu biểu giá (kiểm tra xem giá có nằm trong khung sàn–trần không).");
    } finally {
      setSavingRate(false);
    }
  }

  function openBulkSyncModal() {
    const initialRows = unitTypes.map((ut) => {
      const range = priceRangeByUt.get(ut.id);
      const existing = rates.find(
        (r) => String(r.facilityId) === String(bulkFacilityId) && r.unitTypeId === ut.id
      );
      return {
        unitTypeId: ut.id,
        unitTypeCode: ut.code,
        unitTypeName: ut.name,
        monthlyRate: existing ? String(existing.monthlyRate) : range ? String(range.minMonthlyRate) : "",
        depositAmount: existing ? String(existing.depositAmount) : "",
        bookingFee: existing ? String(existing.bookingFee) : "0",
      };
    });
    setBulkRows(initialRows);
    setBulkModalOpen(true);
  }

  async function handleBulkSyncSubmit(e) {
    e.preventDefault();
    const validItems = bulkRows
      .filter((row) => row.monthlyRate !== "" && Number(row.monthlyRate) >= 0)
      .map((row) => ({
        unitTypeId: Number(row.unitTypeId),
        monthlyRate: Number(row.monthlyRate),
        ...(row.depositAmount !== "" ? { depositAmount: Number(row.depositAmount) } : {}),
        bookingFee: Number(row.bookingFee || 0),
      }));
    if (!bulkFacilityId || validItems.length === 0) {
      setError("Chọn cơ sở và nhập giá cho ít nhất 1 loại kho.");
      return;
    }
    setSavingBulk(true);
    setError("");
    try {
      await operationsApi.bulkSyncRates({
        facilityId: Number(bulkFacilityId),
        validFrom: bulkValidFrom,
        validTo: bulkValidTo || null,
        rates: validItems,
      });
      setBulkModalOpen(false);
      showSuccess(`Đã đồng bộ hàng loạt ${validItems.length} biểu giá thành công.`);
      loadRates();
    } catch (err) {
      setError(err?.message || "Đồng bộ hàng loạt thất bại (kiểm tra khung giá sàn–trần).");
    } finally {
      setSavingBulk(false);
    }
  }

  // --- Handlers: Transfer Processing Fee & Old-Unit Cleaning Fee ---
  async function handleSaveProcessingFee(e) {
    e.preventDefault();
    const amount = Number(processingForm.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Phí xử lý chuyển cơ sở phải >= 0 (không khóa trần).");
      return;
    }
    if (!processingForm.reason.trim()) {
      setError("Vui lòng nhập lý do cập nhật phí xử lý chuyển cơ sở (bắt buộc).");
      return;
    }
    setSavingProcessing(true);
    setError("");
    try {
      await operationsApi.upsertTransferProcessingFee({
        amount,
        validFrom: processingForm.validFrom,
        validTo: processingForm.validTo || null,
        reason: processingForm.reason.trim(),
        isActive: Boolean(processingForm.isActive),
      });
      setProcessingForm((prev) => ({ ...prev, reason: "", validTo: "" }));
      showSuccess("Đã lưu phí xử lý chuyển cơ sở thành công.");
      loadFees();
    } catch (err) {
      const msg = err?.message || "Không thể lưu phí xử lý chuyển cơ sở.";
      setError(
        err?.status === 409
          ? `${msg} (Gợi ý: Rule hiện hành đang được dùng — hãy chọn ngày ValidFrom mới để tạo phiên bản mới.)`
          : msg
      );
    } finally {
      setSavingProcessing(false);
    }
  }

  async function handleSaveCleaningFee(e) {
    e.preventDefault();
    const amount = Number(cleaningForm.amount);
    if (!cleaningForm.unitTypeId) {
      setError("Vui lòng chọn loại kho (UnitType).");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Phí vệ sinh kho cũ phải >= 0.");
      return;
    }
    if (!cleaningForm.reason.trim()) {
      setError("Vui lòng nhập lý do cập nhật phí vệ sinh kho cũ (bắt buộc).");
      return;
    }
    setSavingCleaning(true);
    setError("");
    try {
      // Truyền facilityId: null để áp dụng toàn hệ thống cho giao dịch chuyển kho (nhóm 1)
      await operationsApi.upsertCleaningFee({
        facilityId: null,
        unitTypeId: Number(cleaningForm.unitTypeId),
        amount,
        validFrom: cleaningForm.validFrom,
        validTo: cleaningForm.validTo || null,
        reason: cleaningForm.reason.trim(),
        isActive: Boolean(cleaningForm.isActive),
      });
      setCleaningForm((prev) => ({ ...prev, reason: "", validTo: "" }));
      showSuccess("Đã lưu phí vệ sinh kho cũ toàn hệ thống (facilityId: null) thành công.");
      loadFees();
    } catch (err) {
      const msg = err?.message || "Không thể lưu phí vệ sinh kho cũ.";
      setError(
        err?.status === 409
          ? `${msg} (Gợi ý: Rule đang được dùng — hãy chọn ValidFrom mới để ban hành phiên bản mới.)`
          : msg
      );
    } finally {
      setSavingCleaning(false);
    }
  }

  // --- Handlers: General Fee Rule ---
  async function handleSaveGeneralFee(e) {
    e.preventDefault();
    if (!feeModal) return;
    setSavingFee(true);
    setError("");
    try {
      await operationsApi.upsertFee({
        ...(feeModal.id ? { id: feeModal.id } : {}),
        facilityId: feeModal.facilityId ? Number(feeModal.facilityId) : null,
        code: feeModal.code.trim().toUpperCase(),
        feeType: feeModal.feeType,
        calculationMethod: feeModal.calculationMethod,
        amount: feeModal.calculationMethod !== "percentage" ? Number(feeModal.amount || 0) : null,
        ratePercent: feeModal.calculationMethod === "percentage" ? Number(feeModal.ratePercent || 0) : null,
        graceDays: Number(feeModal.graceDays || 0),
        conditions: feeModal.conditions?.trim() || "{}",
        validFrom: feeModal.validFrom,
        validTo: feeModal.validTo || null,
        isActive: Boolean(feeModal.isActive),
        reason: feeModal.reason?.trim() || null,
      });
      setFeeModal(null);
      showSuccess("Đã lưu quy tắc biểu phí thành công.");
      loadFees();
    } catch (err) {
      setError(err?.message || "Không thể lưu quy tắc biểu phí.");
    } finally {
      setSavingFee(false);
    }
  }

  const selectedRateRange = rateModal ? priceRangeByUt.get(Number(rateModal.unitTypeId)) : null;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Price Ranges, Rates & System Fees</h1>
            <span className="reference-pill">SYS-OPS</span>
          </div>
          <p className="reference-muted mt-0.5">
            Quản lý khung giá sàn–trần, biểu giá thuê theo cơ sở, phí chuyển cơ sở, phí vệ sinh kho cũ và các biểu phí hệ thống.
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            type="button"
            onClick={() => {
              loadRanges();
              if (activeTab === "rates") loadRates();
              if (activeTab === "fees") loadFees();
            }}
            className="reference-refresh"
            title="Làm mới"
          >
            <RefreshCw size={15} className={rangesLoading || ratesLoading || feesLoading ? "animate-spin" : ""} />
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

      {/* 3 Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        {[
          ["ranges", "1. Khung giá sàn–trần (PriceRange)", Sliders],
          ["rates", "2. Biểu giá theo cơ sở (FacilityRate)", Layers],
          ["fees", "3. Biểu phí hệ thống & Chuyển kho (FeeRule)", CircleDollarSign],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setError("");
              setActiveTab(id);
            }}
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

      {/* TAB 1: Price Ranges */}
      {activeTab === "ranges" && (
        <section className="reference-card reference-table-card">
          <div className="reference-card-heading">
            <div>
              <h2>Khung giá sàn–trần theo Loại kho (Price Ranges)</h2>
              <p className="reference-muted">
                Facility Manager chỉ được phép đặt giá thuê cơ sở nằm trong khung [Giá sàn – Giá trần] này.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={rangeFilterUt}
                onChange={(e) => setRangeFilterUt(e.target.value)}
                className="reference-select !w-auto !py-1.5 text-xs"
              >
                <option value="">Tất cả loại kho</option>
                {unitTypes.map((ut) => (
                  <option key={ut.id} value={ut.id}>
                    {ut.code} — {ut.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  setRangeModal({
                    id: null,
                    unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                    minMonthlyRate: "500000",
                    maxMonthlyRate: "2000000",
                    validFrom: todayIso(),
                    validTo: "",
                    reason: "",
                  })
                }
                className="reference-button-primary !py-1.5 !text-xs"
              >
                <Plus size={14} /> Thêm khung giá
              </button>
            </div>
          </div>

          <div className="reference-table-scroll">
            <table className="reference-table">
              <thead>
                <tr>
                  <th>Loại kho</th>
                  <th>Giá sàn / tháng</th>
                  <th>Giá trần / tháng</th>
                  <th>Hiệu lực</th>
                  <th className="text-right pr-6">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rangesLoading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                      Đang tải khung giá...
                    </td>
                  </tr>
                ) : ranges.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                      Chưa có khung giá sàn–trần nào được cấu hình.
                    </td>
                  </tr>
                ) : (
                  ranges.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="font-semibold text-slate-900">{r.unitTypeName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{r.unitTypeCode}</div>
                      </td>
                      <td className="font-bold text-emerald-700">{moneyFmt.format(r.minMonthlyRate)}</td>
                      <td className="font-bold text-blue-700">{moneyFmt.format(r.maxMonthlyRate)}</td>
                      <td className="text-xs text-slate-600">
                        {r.validFrom} → {r.validTo || "Không giới hạn"}
                      </td>
                      <td className="text-right pr-6">
                        <button
                          type="button"
                          onClick={() =>
                            setRangeModal({
                              id: r.id,
                              unitTypeId: String(r.unitTypeId),
                              minMonthlyRate: String(r.minMonthlyRate),
                              maxMonthlyRate: String(r.maxMonthlyRate),
                              validFrom: r.validFrom || todayIso(),
                              validTo: r.validTo || "",
                              reason: "",
                            })
                          }
                          className="reference-button-secondary !py-1 !px-2.5 !text-[11px]"
                        >
                          Chỉnh sửa
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Facility Rates */}
      {activeTab === "rates" && (
        <section className="reference-card reference-table-card">
          <div className="reference-card-heading">
            <div>
              <h2>Biểu giá thuê theo Cơ sở (Facility Rates)</h2>
              <p className="reference-muted">
                Cấu hình giá thuê tháng, tiền cọc và phí đặt giữ chỗ cho từng cơ sở (bắt buộc nằm trong PriceRange).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={rateFilterFacility}
                onChange={(e) => setRateFilterFacility(e.target.value)}
                className="reference-select !w-auto !py-1.5 text-xs"
              >
                <option value="">Tất cả cơ sở</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
              <select
                value={rateFilterUt}
                onChange={(e) => setRateFilterUt(e.target.value)}
                className="reference-select !w-auto !py-1.5 text-xs"
              >
                <option value="">Tất cả loại kho</option>
                {unitTypes.map((ut) => (
                  <option key={ut.id} value={ut.id}>
                    {ut.code} — {ut.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={openBulkSyncModal}
                className="reference-button-secondary !py-1.5 !text-xs"
              >
                <Sparkles size={14} /> Đồng bộ hàng loạt
              </button>
              <button
                type="button"
                onClick={() =>
                  setRateModal({
                    id: null,
                    facilityId: facilities[0]?.id ? String(facilities[0].id) : "",
                    unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                    monthlyRate: "",
                    depositAmount: "",
                    bookingFee: "0",
                    validFrom: todayIso(),
                    validTo: "",
                  })
                }
                className="reference-button-primary !py-1.5 !text-xs"
              >
                <Plus size={14} /> Thêm biểu giá
              </button>
            </div>
          </div>

          <div className="reference-table-scroll">
            <table className="reference-table">
              <thead>
                <tr>
                  <th>Cơ sở</th>
                  <th>Loại kho</th>
                  <th>Giá thuê / tháng</th>
                  <th>Khung sàn–trần</th>
                  <th>Tiền cọc</th>
                  <th>Phí đặt chỗ</th>
                  <th>Hiệu lực</th>
                  <th className="text-right pr-6">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {ratesLoading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                      Đang tải biểu giá cơ sở...
                    </td>
                  </tr>
                ) : rates.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                      Chưa có biểu giá cơ sở nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  rates.map((rate) => {
                    const range = priceRangeByUt.get(rate.unitTypeId);
                    return (
                      <tr key={rate.id}>
                        <td className="font-semibold text-slate-900">{rate.facilityName}</td>
                        <td>{rate.unitTypeName}</td>
                        <td className="font-bold text-blue-700">{moneyFmt.format(rate.monthlyRate)}</td>
                        <td className="text-xs text-slate-500">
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
                            onClick={() =>
                              setRateModal({
                                id: rate.id,
                                facilityId: String(rate.facilityId),
                                unitTypeId: String(rate.unitTypeId),
                                monthlyRate: String(rate.monthlyRate),
                                depositAmount: String(rate.depositAmount),
                                bookingFee: String(rate.bookingFee),
                                validFrom: rate.validFrom || todayIso(),
                                validTo: rate.validTo || "",
                              })
                            }
                            className="reference-button-secondary !py-1 !px-2.5 !text-[11px]"
                          >
                            Sửa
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
      )}

      {/* TAB 3: System Fees + Transfer Processing Fee + Old-Unit Cleaning Fees */}
      {activeTab === "fees" && (
        <div className="space-y-6">
          {/* Sub-section A: Transfer Processing Fee & Old-Unit Cleaning Fees (G1) */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Cross-Facility Processing Fee */}
            <section className="reference-card p-5 space-y-4">
              <div className="flex items-start gap-2.5 border-b border-slate-100 pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <ArrowLeftRight size={17} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Phí xử lý chuyển cơ sở (CROSS_FACILITY_PROCESSING_FEE)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Áp dụng cố định khi chuyển khác cơ sở (`amount &gt;= 0`, không khóa trần; bắt buộc nhập lý do).
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProcessingFee} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Số tiền (VNĐ) <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      required
                      value={processingForm.amount}
                      onChange={(e) => setProcessingForm({ ...processingForm, amount: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">ValidFrom *</span>
                    <input
                      type="date"
                      required
                      value={processingForm.validFrom}
                      onChange={(e) => setProcessingForm({ ...processingForm, validFrom: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">ValidTo (tùy chọn)</span>
                    <input
                      type="date"
                      value={processingForm.validTo}
                      onChange={(e) => setProcessingForm({ ...processingForm, validTo: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Lý do thay đổi (Audit Log) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={processingForm.reason}
                    onChange={(e) => setProcessingForm({ ...processingForm, reason: e.target.value })}
                    className="reference-input"
                    placeholder="VD: Điều chỉnh phí xử lý chuyển kho theo chi phí vận hành..."
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={processingForm.isActive}
                      onChange={(e) => setProcessingForm({ ...processingForm, isActive: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>Đang kích hoạt (Active)</span>
                  </label>
                  <button type="submit" disabled={savingProcessing} className="reference-button-primary !py-1.5 !text-xs">
                    <Save size={13} />
                    {savingProcessing ? "Đang lưu..." : "Lưu phí chuyển cơ sở"}
                  </button>
                </div>
              </form>

              <div className="border-t border-slate-100 pt-3">
                <span className="text-[11px] font-bold uppercase text-slate-500 block mb-2">
                  Phiên bản phí xử lý hiện có ({transferFeeOverview?.processingFees?.length || 0})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(transferFeeOverview?.processingFees || []).map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs"
                    >
                      <span className="font-bold text-slate-900">{moneyFmt.format(f.amount || 0)}</span>
                      <span className="text-slate-500">
                        {f.validFrom} → {f.validTo || "∞"}
                      </span>
                      <span className={`reference-status ${f.isActive ? "active" : "inactive"}`}>
                        {f.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Old-Unit Cleaning Fees (Global facilityId: null) */}
            <section className="reference-card p-5 space-y-4">
              <div className="flex items-start gap-2.5 border-b border-slate-100 pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Sparkles size={17} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Phí vệ sinh kho cũ theo Loại kho (Hybrid — facilityId: null)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Áp dụng toàn hệ thống theo loại kho rời đi (`0đ` cho kho khô; thu phí theo loại kho chuyên dụng).
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveCleaningFee} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Loại kho cũ (UnitType) <span className="text-rose-500">*</span>
                    </span>
                    <select
                      required
                      value={cleaningForm.unitTypeId}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, unitTypeId: e.target.value })}
                      className="reference-select text-xs"
                    >
                      {unitTypes.map((ut) => (
                        <option key={ut.id} value={ut.id}>
                          {ut.code} — {ut.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Phí vệ sinh (VNĐ) <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      required
                      value={cleaningForm.amount}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, amount: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">ValidFrom *</span>
                    <input
                      type="date"
                      required
                      value={cleaningForm.validFrom}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, validFrom: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">ValidTo (tùy chọn)</span>
                    <input
                      type="date"
                      value={cleaningForm.validTo}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, validTo: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Lý do thay đổi (Audit Log) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={cleaningForm.reason}
                    onChange={(e) => setCleaningForm({ ...cleaningForm, reason: e.target.value })}
                    className="reference-input"
                    placeholder="VD: Chuẩn hóa biểu phí vệ sinh kho lạnh..."
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cleaningForm.isActive}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, isActive: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>Đang kích hoạt (Active)</span>
                  </label>
                  <button type="submit" disabled={savingCleaning} className="reference-button-primary !py-1.5 !text-xs">
                    <Save size={13} />
                    {savingCleaning ? "Đang lưu..." : "Lưu phí vệ sinh"}
                  </button>
                </div>
              </form>

              <div className="border-t border-slate-100 pt-3">
                <span className="text-[11px] font-bold uppercase text-slate-500 block mb-2">
                  Biểu phí vệ sinh theo loại kho ({transferFeeOverview?.cleaningFees?.length || 0})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(transferFeeOverview?.cleaningFees || []).map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs"
                    >
                      <span className="font-mono text-slate-700">{f.unitTypeName || f.code}</span>
                      <span className="font-bold text-slate-900">{moneyFmt.format(f.amount || 0)}</span>
                      <span className="text-slate-500">{f.validFrom}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Sub-section B: General Fee Rules Table */}
          <section className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <div>
                <h2>Toàn bộ Biểu phí Hệ thống (Fee Rules)</h2>
                <p className="reference-muted">Phí quá hạn, hư hỏng, mất chìa khóa, bảo trì và các biểu phí bổ sung.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFeeModal({
                    id: null,
                    facilityId: "",
                    code: "",
                    feeType: "late_fee",
                    calculationMethod: "flat",
                    amount: "50000",
                    ratePercent: "",
                    graceDays: "0",
                    conditions: "{}",
                    validFrom: todayIso(),
                    validTo: "",
                    isActive: true,
                    reason: "",
                  })
                }
                className="reference-button-primary !py-1.5 !text-xs"
              >
                <Plus size={14} /> Thêm Fee Rule
              </button>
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
                    <th>Grace Days</th>
                    <th>Hiệu lực</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {feesLoading ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                        Đang tải biểu phí...
                      </td>
                    </tr>
                  ) : feesList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                        Chưa có biểu phí nào.
                      </td>
                    </tr>
                  ) : (
                    feesList.map((fee) => (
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
                        <td>{fee.graceDays}</td>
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

          {/* Sub-section C: Transfer & Cleaning Fee Audit History */}
          <section className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <div className="flex items-center gap-2">
                <History size={16} className="text-slate-600" />
                <h2>Lịch sử kiểm toán thay đổi Biểu phí (Audit History)</h2>
              </div>
              <span className="reference-pill">{transferFeeOverview?.auditHistory?.length || 0} bản ghi</span>
            </div>
            <div className="reference-table-scroll">
              <table className="reference-table text-xs">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện</th>
                    <th>Hành động</th>
                    <th>Rule ID</th>
                    <th>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {!transferFeeOverview?.auditHistory?.length ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Chưa có lịch sử chỉnh sửa biểu phí chuyển kho/vệ sinh.
                      </td>
                    </tr>
                  ) : (
                    transferFeeOverview.auditHistory.map((log) => (
                      <tr key={log.auditLogId}>
                        <td className="whitespace-nowrap text-slate-600">{formatDateTime(log.occurredAt)}</td>
                        <td className="font-mono text-slate-900">{log.actorEmail || `#${log.actorUserId ?? "—"}`}</td>
                        <td>
                          <span className="reference-pill !py-0.5 !px-2 !text-[10px]">{log.action}</span>
                        </td>
                        <td className="font-mono text-slate-500">#{log.entityId}</td>
                        <td className="text-slate-700">{log.reason || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Upsert Price Range */}
      {rangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {rangeModal.id ? "Cập nhật Khung giá sàn–trần" : "Thêm Khung giá sàn–trần"}
              </h3>
              <button type="button" onClick={() => setRangeModal(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRange} className="space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Loại kho *</span>
                <select
                  required
                  value={rangeModal.unitTypeId}
                  onChange={(e) => setRangeModal({ ...rangeModal, unitTypeId: e.target.value })}
                  className="reference-select"
                >
                  {unitTypes.map((ut) => (
                    <option key={ut.id} value={ut.id}>
                      {ut.code} — {ut.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Giá sàn / tháng (VNĐ) *</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rangeModal.minMonthlyRate}
                    onChange={(e) => setRangeModal({ ...rangeModal, minMonthlyRate: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Giá trần / tháng (VNĐ) *</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rangeModal.maxMonthlyRate}
                    onChange={(e) => setRangeModal({ ...rangeModal, maxMonthlyRate: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidFrom *</span>
                  <input
                    type="date"
                    required
                    value={rangeModal.validFrom}
                    onChange={(e) => setRangeModal({ ...rangeModal, validFrom: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidTo (tùy chọn)</span>
                  <input
                    type="date"
                    value={rangeModal.validTo}
                    onChange={(e) => setRangeModal({ ...rangeModal, validTo: e.target.value })}
                    className="reference-input"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Lý do (tùy chọn)</span>
                <input
                  type="text"
                  value={rangeModal.reason}
                  onChange={(e) => setRangeModal({ ...rangeModal, reason: e.target.value })}
                  className="reference-input"
                  placeholder="Ghi chú thay đổi khung giá..."
                />
              </label>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setRangeModal(null)} className="reference-button-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={savingRange} className="reference-button-primary">
                  {savingRange ? "Đang lưu..." : "Lưu khung giá"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Upsert Facility Rate */}
      {rateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {rateModal.id ? "Cập nhật Biểu giá Cơ sở" : "Thêm Biểu giá Cơ sở"}
              </h3>
              <button type="button" onClick={() => setRateModal(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRate} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Cơ sở *</span>
                  <select
                    required
                    value={rateModal.facilityId}
                    onChange={(e) => setRateModal({ ...rateModal, facilityId: e.target.value })}
                    className="reference-select"
                  >
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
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
              </div>
              {selectedRateRange && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-800">
                  Khung giá hiệu lực:{" "}
                  <strong>
                    {moneyFmt.format(selectedRateRange.minMonthlyRate)} – {moneyFmt.format(selectedRateRange.maxMonthlyRate)}
                  </strong>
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
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Tiền cọc (tùy chọn)</span>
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
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Phí đặt chỗ</span>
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
                <button type="button" onClick={() => setRateModal(null)} className="reference-button-secondary">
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

      {/* Modal: Bulk Sync Rates */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Đồng bộ Biểu giá Hàng loạt (Bulk Sync)</h3>
                <p className="text-xs text-slate-500">POST /api/v1/operations/pricing/rates/bulk-sync</p>
              </div>
              <button type="button" onClick={() => setBulkModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleBulkSyncSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Cơ sở *</span>
                  <select
                    value={bulkFacilityId}
                    onChange={(e) => setBulkFacilityId(e.target.value)}
                    className="reference-select text-xs"
                  >
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidFrom *</span>
                  <input
                    type="date"
                    required
                    value={bulkValidFrom}
                    onChange={(e) => setBulkValidFrom(e.target.value)}
                    className="reference-input text-xs"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidTo (tùy chọn)</span>
                  <input
                    type="date"
                    value={bulkValidTo}
                    onChange={(e) => setBulkValidTo(e.target.value)}
                    className="reference-input text-xs"
                  />
                </label>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="reference-table text-xs">
                  <thead>
                    <tr>
                      <th>Loại kho</th>
                      <th>Khung sàn–trần</th>
                      <th>Giá tháng (VNĐ)</th>
                      <th>Tiền cọc</th>
                      <th>Phí giữ chỗ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkRows.map((row, idx) => {
                      const range = priceRangeByUt.get(row.unitTypeId);
                      return (
                        <tr key={row.unitTypeId}>
                          <td>
                            <strong className="text-slate-900">{row.unitTypeName}</strong>
                            <div className="font-mono text-[10px] text-slate-400">{row.unitTypeCode}</div>
                          </td>
                          <td className="text-slate-500">
                            {range
                              ? `${moneyFmt.format(range.minMonthlyRate)} – ${moneyFmt.format(range.maxMonthlyRate)}`
                              : "—"}
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.monthlyRate}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], monthlyRate: e.target.value };
                                setBulkRows(next);
                              }}
                              className="reference-input !py-1 text-xs"
                              placeholder="Bỏ trống = bỏ qua"
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.depositAmount}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], depositAmount: e.target.value };
                                setBulkRows(next);
                              }}
                              className="reference-input !py-1 text-xs"
                              placeholder="= Giá tháng"
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.bookingFee}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], bookingFee: e.target.value };
                                setBulkRows(next);
                              }}
                              className="reference-input !py-1 text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setBulkModalOpen(false)} className="reference-button-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={savingBulk} className="reference-button-primary">
                  {savingBulk ? "Đang đồng bộ..." : "Xác nhận đồng bộ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: General Fee Rule */}
      {feeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">Thêm / Cập nhật Biểu phí Hệ thống</h3>
              <button type="button" onClick={() => setFeeModal(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveGeneralFee} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Mã phí (Code) *</span>
                  <input
                    type="text"
                    required
                    value={feeModal.code}
                    onChange={(e) => setFeeModal({ ...feeModal, code: e.target.value })}
                    className="reference-input font-mono uppercase"
                    placeholder="VD: LATE_FEE_STANDARD"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Loại phí *</span>
                  <select
                    value={feeModal.feeType}
                    onChange={(e) => setFeeModal({ ...feeModal, feeType: e.target.value })}
                    className="reference-select"
                  >
                    {FEE_TYPES.map((ft) => (
                      <option key={ft.value} value={ft.value}>
                        {ft.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Cách tính *</span>
                  <select
                    value={feeModal.calculationMethod}
                    onChange={(e) => setFeeModal({ ...feeModal, calculationMethod: e.target.value })}
                    className="reference-select"
                  >
                    {CALC_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
                {feeModal.calculationMethod === "percentage" ? (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Tỷ lệ (%) *</span>
                    <input
                      type="number"
                      min="0.0001"
                      step="0.01"
                      required
                      value={feeModal.ratePercent}
                      onChange={(e) => setFeeModal({ ...feeModal, ratePercent: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                ) : (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Số tiền (VNĐ) *</span>
                    <input
                      type="number"
                      min="0"
                      required
                      value={feeModal.amount}
                      onChange={(e) => setFeeModal({ ...feeModal, amount: e.target.value })}
                      className="reference-input"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Cơ sở (để trống = toàn hệ thống)</span>
                  <select
                    value={feeModal.facilityId}
                    onChange={(e) => setFeeModal({ ...feeModal, facilityId: e.target.value })}
                    className="reference-select"
                  >
                    <option value="">Toàn hệ thống (Global)</option>
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Số ngày ân hạn (Grace Days)</span>
                  <input
                    type="number"
                    min="0"
                    value={feeModal.graceDays}
                    onChange={(e) => setFeeModal({ ...feeModal, graceDays: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidFrom *</span>
                  <input
                    type="date"
                    required
                    value={feeModal.validFrom}
                    onChange={(e) => setFeeModal({ ...feeModal, validFrom: e.target.value })}
                    className="reference-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">ValidTo (tùy chọn)</span>
                  <input
                    type="date"
                    value={feeModal.validTo}
                    onChange={(e) => setFeeModal({ ...feeModal, validTo: e.target.value })}
                    className="reference-input"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Lý do (tùy chọn)</span>
                <input
                  type="text"
                  value={feeModal.reason}
                  onChange={(e) => setFeeModal({ ...feeModal, reason: e.target.value })}
                  className="reference-input"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setFeeModal(null)} className="reference-button-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={savingFee} className="reference-button-primary">
                  {savingFee ? "Đang lưu..." : "Lưu Fee Rule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
