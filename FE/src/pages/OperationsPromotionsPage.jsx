import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Power,
  RefreshCw,
  Search,
  Tag,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dateFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : dateFmt.format(d);
};

const todayIso = () => new Date().toISOString().slice(0, 10);
const nextMonthIso = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
};

const initialForm = {
  code: "",
  name: "",
  description: "",
  discountType: "percentage",
  discountValue: "10",
  maxDiscountAmount: "",
  usageLimit: "",
  perCustomerLimit: "1",
  validFrom: todayIso(),
  validTo: nextMonthIso(),
  isActive: true,
  ruleFacilityId: "",
  ruleUnitTypeId: "",
  ruleMinimumMonths: "",
};

export default function OperationsPromotionsPage() {
  const [filters, setFilters] = useState({
    Search: "",
    DiscountType: "",
    IsActive: "",
    PageNumber: 1,
    PageSize: 20,
  });
  const [searchInput, setSearchInput] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.Search === searchInput.trim()
          ? prev
          : { ...prev, Search: searchInput.trim(), PageNumber: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    Promise.all([
      operationsApi.getFacilities({ PageSize: 100 }).catch(() => ({ items: [] })),
      catalogApi.getUnitTypes().catch(() => []),
    ]).then(([facRes, utList]) => {
      setFacilities(facRes?.items || []);
      setUnitTypes(Array.isArray(utList) ? utList : []);
    });
  }, []);

  const loadPromotions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        PageNumber: filters.PageNumber,
        PageSize: filters.PageSize,
        ...(filters.Search ? { Search: filters.Search } : {}),
        ...(filters.DiscountType ? { DiscountType: filters.DiscountType } : {}),
        ...(filters.IsActive !== "" ? { IsActive: filters.IsActive === "true" } : {}),
      };
      const res = await operationsApi.getPromotions(params);
      setData(res);
    } catch (err) {
      setError(err?.message || "Không thể tải danh sách khuyến mãi.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadPromotions();
  }, [loadPromotions]);

  async function handleToggleStatus(promo) {
    setTogglingId(promo.id);
    setError("");
    try {
      await operationsApi.updatePromotionStatus(promo.id, { isActive: !promo.isActive });
      setNotice(
        `Đã ${!promo.isActive ? "kích hoạt" : "tạm tắt"} chương trình "${promo.code}".`
      );
      loadPromotions();
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setError(err?.message || "Không thể cập nhật trạng thái khuyến mãi.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.code.trim() || !form.name.trim()) {
      setFormError("Vui lòng nhập mã code và tên chương trình.");
      return;
    }
    const discountValue = Number(form.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      setFormError("Giá trị giảm giá phải lớn hơn 0.");
      return;
    }
    if (form.discountType === "percentage" && discountValue > 100) {
      setFormError("Giảm giá theo phần trăm không được vượt quá 100%.");
      return;
    }
    if (form.validTo <= form.validFrom) {
      setFormError("Ngày kết thúc phải lớn hơn ngày bắt đầu.");
      return;
    }

    const rules = [];
    if (form.ruleFacilityId) {
      rules.push({ ruleType: "facility", operator: "eq", ruleValue: String(form.ruleFacilityId) });
    }
    if (form.ruleUnitTypeId) {
      rules.push({ ruleType: "unit_type", operator: "eq", ruleValue: String(form.ruleUnitTypeId) });
    }
    if (form.ruleMinimumMonths) {
      rules.push({
        ruleType: "minimum_months",
        operator: "gte",
        ruleValue: String(form.ruleMinimumMonths),
      });
    }

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      discountType: form.discountType,
      discountValue,
      maxDiscountAmount: form.maxDiscountAmount !== "" ? Number(form.maxDiscountAmount) : null,
      usageLimit: form.usageLimit !== "" ? Number(form.usageLimit) : null,
      perCustomerLimit: form.perCustomerLimit !== "" ? Number(form.perCustomerLimit) : null,
      validFrom: `${form.validFrom}T00:00:00+07:00`,
      validTo: `${form.validTo}T23:59:59+07:00`,
      isActive: Boolean(form.isActive),
      rules,
    };

    setSaving(true);
    try {
      await operationsApi.createPromotion(payload);
      setShowCreate(false);
      setForm(initialForm);
      setNotice(`Đã tạo chương trình khuyến mãi "${payload.code}" thành công.`);
      loadPromotions();
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setFormError(err?.message || "Không thể tạo chương trình khuyến mãi.");
    } finally {
      setSaving(false);
    }
  }

  const items = data?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>Promotions & Fee Waivers</h1>
            {data && <span className="reference-pill">{data.totalCount} chương trình</span>}
          </div>
          <p className="reference-muted mt-0.5">
            Tạo mã giảm giá, chương trình ưu đãi dài hạn và bật/tắt áp dụng toàn chuỗi hoặc theo cơ sở.
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            type="button"
            onClick={() => {
              setFormError("");
              setShowCreate(true);
            }}
            className="reference-button-primary"
          >
            <Plus size={15} /> Tạo khuyến mãi mới
          </button>
          <button
            type="button"
            onClick={loadPromotions}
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
          <CheckCircle2 size={16} className="text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="reference-error">
          <AlertTriangle size={18} />
          <p>{error}</p>
        </div>
      )}

      {/* Filter Bar */}
      <section className="reference-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="reference-search min-w-[240px] flex-1 max-w-sm">
            <Search size={15} className="text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo mã code hoặc tên chương trình..."
            />
          </div>

          <select
            value={filters.DiscountType}
            onChange={(e) => setFilters({ ...filters, DiscountType: e.target.value, PageNumber: 1 })}
            className="reference-select !w-auto text-xs"
          >
            <option value="">Tất cả loại giảm</option>
            <option value="percentage">Phần trăm (%)</option>
            <option value="fixed">Số tiền cố định (VNĐ)</option>
          </select>

          <select
            value={filters.IsActive}
            onChange={(e) => setFilters({ ...filters, IsActive: e.target.value, PageNumber: 1 })}
            className="reference-select !w-auto text-xs"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="true">Đang bật (Active)</option>
            <option value="false">Đã tắt (Inactive)</option>
          </select>
        </div>
      </section>

      {/* Table */}
      <section className="reference-card reference-table-card">
        <div className="reference-card-heading">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-blue-600" />
            <h2>Danh sách chương trình khuyến mãi</h2>
          </div>
          {data && (
            <span className="reference-pill">
              Trang {data.pageNumber} / {Math.max(1, data.totalPages)}
            </span>
          )}
        </div>

        <div className="reference-table-scroll">
          <table className="reference-table">
            <thead>
              <tr>
                <th>Mã Code</th>
                <th>Tên chương trình</th>
                <th>Mức giảm</th>
                <th>Giới hạn lượt</th>
                <th>Điều kiện áp dụng (Rules)</th>
                <th>Thời gian hiệu lực</th>
                <th>Trạng thái</th>
                <th className="text-right pr-6">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    Đang tải danh sách khuyến mãi...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    Chưa có chương trình khuyến mãi nào.
                  </td>
                </tr>
              ) : (
                items.map((promo) => (
                  <tr key={promo.id}>
                    <td>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        {promo.code}
                      </span>
                    </td>
                    <td>
                      <div className="font-semibold text-slate-900">{promo.name}</div>
                      {promo.description && (
                        <div className="text-[11px] text-slate-500 max-w-xs truncate">{promo.description}</div>
                      )}
                    </td>
                    <td>
                      <strong className="text-slate-900">
                        {promo.discountType === "percentage"
                          ? `${promo.discountValue}%`
                          : moneyFmt.format(promo.discountValue)}
                      </strong>
                      {promo.maxDiscountAmount != null && (
                        <div className="text-[11px] text-slate-500">
                          Tối đa {moneyFmt.format(promo.maxDiscountAmount)}
                        </div>
                      )}
                    </td>
                    <td className="text-xs text-slate-700">
                      <div>Tổng: {promo.usageLimit ?? "Không giới hạn"}</div>
                      <div className="text-slate-500">Mỗi khách: {promo.perCustomerLimit ?? "∞"}</div>
                    </td>
                    <td>
                      {!promo.rules?.length ? (
                        <span className="text-xs text-slate-400">Toàn hệ thống</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {promo.rules.map((r) => (
                            <span
                              key={r.id || `${r.ruleType}-${r.ruleValue}`}
                              className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-700"
                            >
                              {r.ruleType} {r.operator} {r.ruleValue}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="text-xs text-slate-600 whitespace-nowrap">
                      <div>{formatDate(promo.validFrom)}</div>
                      <div className="text-slate-400">→ {formatDate(promo.validTo)}</div>
                    </td>
                    <td>
                      <span className={`reference-status ${promo.isActive ? "active" : "inactive"}`}>
                        {promo.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="text-right pr-6">
                      <button
                        type="button"
                        disabled={togglingId === promo.id}
                        onClick={() => handleToggleStatus(promo)}
                        className="reference-button-secondary !py-1 !px-2.5 !text-[11px]"
                      >
                        <Power size={12} />
                        {togglingId === promo.id ? "..." : promo.isActive ? "Tắt" : "Bật"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Create Promotion */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Tạo Chương trình Khuyến mãi / Voucher</h3>
                <p className="text-xs text-slate-500">POST /api/v1/operations/promotions</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div role="alert" className="reference-error mb-4">
                <AlertTriangle size={18} />
                <p>{formError}</p>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Mã khuyến mãi (Code) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="reference-input font-mono uppercase"
                    placeholder="VD: SUMMER2026"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Tên chương trình <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="reference-input"
                    placeholder="VD: Ưu đãi thuê kho mùa hè 10%"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Loại giảm giá</span>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                    className="reference-select"
                  >
                    <option value="percentage">Phần trăm (%)</option>
                    <option value="fixed">Số tiền cố định (VNĐ)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Giá trị giảm ({form.discountType === "percentage" ? "%" : "VNĐ"}) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={form.discountType === "percentage" ? "100" : undefined}
                    required
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="reference-input"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Giảm tối đa (VNĐ — tùy chọn)</span>
                  <input
                    type="number"
                    min="1"
                    value={form.maxDiscountAmount}
                    onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                    className="reference-input"
                    placeholder="Bỏ trống nếu không giới hạn"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Tổng lượt dùng</span>
                    <input
                      type="number"
                      min="1"
                      value={form.usageLimit}
                      onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                      className="reference-input"
                      placeholder="∞"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Lượt / khách</span>
                    <input
                      type="number"
                      min="1"
                      value={form.perCustomerLimit}
                      onChange={(e) => setForm({ ...form, perCustomerLimit: e.target.value })}
                      className="reference-input"
                      placeholder="1"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Từ ngày <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={form.validFrom}
                    onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                    className="reference-input"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Đến ngày <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={form.validTo}
                    onChange={(e) => setForm({ ...form, validTo: e.target.value })}
                    className="reference-input"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Mô tả</span>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="reference-input"
                  placeholder="Ghi chú phạm vi chương trình..."
                />
              </label>

              {/* Optional Rules */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <span className="text-xs font-bold text-slate-800 block">
                  Điều kiện áp dụng tùy chọn (Rules)
                </span>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-slate-600">Cơ sở cụ thể</span>
                    <select
                      value={form.ruleFacilityId}
                      onChange={(e) => setForm({ ...form, ruleFacilityId: e.target.value })}
                      className="reference-select text-xs"
                    >
                      <option value="">Tất cả cơ sở</option>
                      {facilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.code} — {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-slate-600">Loại kho cụ thể</span>
                    <select
                      value={form.ruleUnitTypeId}
                      onChange={(e) => setForm({ ...form, ruleUnitTypeId: e.target.value })}
                      className="reference-select text-xs"
                    >
                      <option value="">Tất cả loại kho</option>
                      {unitTypes.map((ut) => (
                        <option key={ut.id} value={ut.id}>
                          {ut.code} — {ut.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Số tháng thuê tối thiểu (1–12)
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={form.ruleMinimumMonths}
                      onChange={(e) => setForm({ ...form, ruleMinimumMonths: e.target.value })}
                      className="reference-input text-xs"
                      placeholder="VD: 3"
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="reference-button-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="reference-button-primary">
                  {saving ? "Đang tạo..." : "Tạo khuyến mãi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
