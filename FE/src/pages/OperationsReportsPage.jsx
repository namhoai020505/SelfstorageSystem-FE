import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  RefreshCw,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const numFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

const RENTAL_STATUSES = [
  { value: "", label: "Tất cả trạng thái hợp đồng" },
  { value: "active", label: "Đang thuê (active)" },
  { value: "pending_check_in", label: "Chờ nhận kho (pending_check_in)" },
  { value: "overdue", label: "Quá hạn (overdue)" },
  { value: "delinquent", label: "Nợ xấu (delinquent)" },
  { value: "ended", label: "Đã kết thúc (ended)" },
  { value: "cancelled", label: "Đã hủy (cancelled)" },
];

export default function OperationsReportsPage() {
  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [filters, setFilters] = useState({
    facilityId: "",
    unitTypeId: "",
    rentalStatus: "",
    fromDate: "",
    toDate: "",
  });
  const [applied, setApplied] = useState({
    facilityId: "",
    unitTypeId: "",
    rentalStatus: "",
    fromDate: "",
    toDate: "",
  });

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.all([
      operationsApi.getFacilities({ PageSize: 100 }).catch(() => ({ items: [] })),
      catalogApi.getUnitTypes().catch(() => []),
    ]).then(([facRes, utList]) => {
      setFacilities(facRes?.items || []);
      setUnitTypes(Array.isArray(utList) ? utList : []);
    });
  }, []);

  const loadReport = useCallback(async (params) => {
    setLoading(true);
    setError("");
    try {
      const data = await operationsApi.getSystemReport(params);
      setReport(data);
    } catch (err) {
      setError(err?.message || "Không thể tải báo cáo toàn hệ thống.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(applied);
  }, [applied, loadReport]);

  function handleApply(e) {
    e.preventDefault();
    if (filters.fromDate && filters.toDate && filters.toDate < filters.fromDate) {
      setError("Ngày kết thúc (ToDate) phải lớn hơn hoặc bằng ngày bắt đầu (FromDate).");
      return;
    }
    setApplied({ ...filters });
  }

  function handleReset() {
    const empty = { facilityId: "", unitTypeId: "", rentalStatus: "", fromDate: "", toDate: "" };
    setFilters(empty);
    setApplied(empty);
  }

  async function handleExportCsv() {
    setExporting(true);
    setError("");
    setNotice("");
    try {
      const res = await operationsApi.exportSystemReportCsv(applied);
      setNotice(`Đã xuất báo cáo CSV (${res.fileName}) thành công — mở chuẩn tiếng Việt trên Excel.`);
      setTimeout(() => setNotice(""), 4500);
    } catch (err) {
      setError(err?.message || "Không thể xuất file CSV báo cáo.");
    } finally {
      setExporting(false);
    }
  }

  const facilityRows = report?.facilityPerformance || [];
  const unitTypeRows = report?.unitTypeBreakdown || [];
  const statusRows = report?.rentalStatusBreakdown || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="reference-toolbar">
        <div>
          <div className="flex items-center gap-3">
            <h1>System Reports & Export</h1>
            <span className="reference-pill">SYS-OPS</span>
          </div>
          <p className="reference-muted mt-0.5">
            Tổng hợp doanh thu, tỷ lệ lấp đầy, hiệu suất cơ sở, cơ cấu loại kho và xuất file CSV (UTF-8 BOM).
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            type="button"
            disabled={exporting || loading}
            onClick={handleExportCsv}
            className="reference-button-primary"
          >
            <Download size={15} />
            <span>{exporting ? "Đang xuất CSV..." : "Xuất báo cáo CSV"}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadReport(applied)}
            className="reference-refresh"
            title="Làm mới báo cáo"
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

      {/* Filters */}
      <form onSubmit={handleApply} className="reference-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Cơ sở</span>
            <select
              value={filters.facilityId}
              onChange={(e) => setFilters({ ...filters, facilityId: e.target.value })}
              className="reference-select text-xs"
            >
              <option value="">Toàn chuỗi</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} — {f.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Loại kho</span>
            <select
              value={filters.unitTypeId}
              onChange={(e) => setFilters({ ...filters, unitTypeId: e.target.value })}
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
            <span className="mb-1 block text-xs font-semibold text-slate-600">Trạng thái HĐ</span>
            <select
              value={filters.rentalStatus}
              onChange={(e) => setFilters({ ...filters, rentalStatus: e.target.value })}
              className="reference-select text-xs"
            >
              {RENTAL_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Từ ngày</span>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
              className="reference-input text-xs"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Đến ngày</span>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
              className="reference-input text-xs"
            />
          </label>

          <div className="flex items-center gap-2">
            <button type="submit" className="reference-button-primary flex-1 justify-center !py-2 !text-xs">
              Lọc
            </button>
            <button type="button" onClick={handleReset} className="reference-button-secondary !py-2 !px-3 !text-xs">
              Reset
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="reference-card p-12 text-center text-xs text-slate-400">
          <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-blue-600" />
          Đang tổng hợp dữ liệu báo cáo...
        </div>
      ) : report ? (
        <>
          {/* Block 1: KPI Overview Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="reference-card p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tổng doanh thu</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-blue-700">
                {moneyFmt.format(report.totalRevenue || 0)}
              </strong>
              <span className="text-[11px] text-slate-500">
                {report.fromDate || report.toDate
                  ? `${report.fromDate || "..."} → ${report.toDate || "..."}`
                  : "Toàn thời gian"}
              </span>
            </div>

            <div className="reference-card p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tỷ lệ lấp đầy chuỗi</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-slate-900">
                {numFmt.format(report.overallOccupancyRatePercent || 0)}%
              </strong>
              <span className="text-[11px] text-slate-500">
                {report.occupiedUnits} đang thuê / {report.totalUnits} tổng ô kho
              </span>
            </div>

            <div className="reference-card p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tình trạng ô kho</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-emerald-700">
                {report.availableUnits} <span className="text-xs font-semibold text-slate-500">trống</span>
              </strong>
              <span className="text-[11px] text-slate-500">
                Bảo trì: {report.maintenanceUnits} ô
              </span>
            </div>

            <div className="reference-card p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Hợp đồng & Quá hạn</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-slate-900">
                {report.totalAgreements} <span className="text-xs font-semibold text-slate-500">HĐ</span>
              </strong>
              <span className={`text-[11px] font-semibold ${report.overdueAgreements > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                Quá hạn: {report.overdueAgreements} hợp đồng
              </span>
            </div>
          </div>

          {/* Block 2: Facility Performance Table */}
          <section className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-blue-600" />
                <h2>Hiệu suất theo Cơ sở (Facility Performance)</h2>
              </div>
              <span className="reference-pill">{facilityRows.length} cơ sở</span>
            </div>

            <div className="reference-table-scroll">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th>Cơ sở</th>
                    <th>Trạng thái</th>
                    <th>Tổng ô</th>
                    <th>Đang thuê</th>
                    <th>Còn trống</th>
                    <th>Bảo trì</th>
                    <th className="min-w-[160px]">Tỷ lệ lấp đầy</th>
                    <th>HĐ hiệu lực / Quá hạn</th>
                    <th className="text-right pr-6">Doanh thu</th>
                  </tr>
                </thead>
                <tbody>
                  {facilityRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-xs text-slate-400">
                        Không có dữ liệu cơ sở cho bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    facilityRows.map((row) => {
                      const pct = Math.max(0, Math.min(100, Number(row.occupancyRatePercent) || 0));
                      return (
                        <tr key={row.facilityId}>
                          <td>
                            <div className="font-semibold text-slate-900">{row.facilityName}</div>
                            <div className="font-mono text-[11px] text-slate-400">{row.facilityCode}</div>
                          </td>
                          <td>
                            <span className={`reference-status ${String(row.status || "").toLowerCase()}`}>
                              {row.status}
                            </span>
                          </td>
                          <td className="font-semibold">{row.totalUnits}</td>
                          <td className="font-semibold text-blue-600">{row.occupiedUnits}</td>
                          <td className="font-semibold text-emerald-600">{row.availableUnits}</td>
                          <td className="text-amber-600 font-semibold">{row.maintenanceUnits}</td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <div className="h-2 w-24 rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
                                <div
                                  className={`h-full rounded-full ${pct >= 80 ? "bg-amber-500" : "bg-blue-600"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-800">{numFmt.format(pct)}%</span>
                            </div>
                          </td>
                          <td className="text-xs">
                            <span className="font-semibold text-slate-800">{row.activeAgreements}</span>
                            {" / "}
                            <span className={row.overdueAgreements > 0 ? "font-bold text-rose-600" : "text-slate-400"}>
                              {row.overdueAgreements} quá hạn
                            </span>
                          </td>
                          <td className="text-right pr-6 font-bold text-slate-900">
                            {moneyFmt.format(row.revenue || 0)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Block 3: Unit Type Breakdown & Rental Status Breakdown */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="reference-card reference-table-card lg:col-span-8">
              <div className="reference-card-heading">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-blue-600" />
                  <h2>Cơ cấu theo Loại kho (Unit Type Breakdown)</h2>
                </div>
              </div>
              <div className="reference-table-scroll">
                <table className="reference-table">
                  <thead>
                    <tr>
                      <th>Loại kho</th>
                      <th>Tổng ô</th>
                      <th>Đang thuê</th>
                      <th>Lấp đầy</th>
                      <th>Số HĐ</th>
                      <th className="text-right pr-6">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unitTypeRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                          Không có dữ liệu loại kho.
                        </td>
                      </tr>
                    ) : (
                      unitTypeRows.map((ut) => (
                        <tr key={ut.unitTypeId}>
                          <td>
                            <div className="font-semibold text-slate-900">{ut.unitTypeName}</div>
                            <div className="font-mono text-[11px] text-slate-400">{ut.unitTypeCode}</div>
                          </td>
                          <td>{ut.totalUnits}</td>
                          <td className="font-semibold text-blue-600">{ut.occupiedUnits}</td>
                          <td className="font-semibold">{numFmt.format(ut.occupancyRatePercent || 0)}%</td>
                          <td>{ut.agreementCount}</td>
                          <td className="text-right pr-6 font-bold text-slate-900">
                            {moneyFmt.format(ut.revenue || 0)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="reference-card reference-table-card lg:col-span-4">
              <div className="reference-card-heading">
                <h2>Phân bổ Trạng thái Hợp đồng</h2>
              </div>
              <div className="p-4 space-y-2.5">
                {statusRows.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">Chưa có dữ liệu hợp đồng.</p>
                ) : (
                  statusRows.map((st) => {
                    const share =
                      report.totalAgreements > 0
                        ? Math.round((st.count / report.totalAgreements) * 100)
                        : 0;
                    return (
                      <div key={st.status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-slate-700">{st.status}</span>
                          <span className="font-bold text-slate-900">
                            {st.count} <span className="text-[11px] font-normal text-slate-400">({share}%)</span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${share}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
