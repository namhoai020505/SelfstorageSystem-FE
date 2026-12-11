import { useLanguage } from "../context/LanguageContext";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Users,
  RefreshCw,
  Boxes,
  Search,
  Download,
  Upload,
  TriangleAlert,
  ChartNoAxesCombined,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import PeakAccessHoursPanel from "../components/PeakAccessHoursPanel";

function formatValue(value, type, isVi) {
  if (value == null) return "—";
  const locale = isVi ? "vi-VN" : "en-US";
  if (type === "money") {
    const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Number(value) || 0);
    return isVi ? `${formatted} đ` : `${formatted} VND`;
  }
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Number(value) || 0);
  return type === "rate" ? `${formatted}%` : formatted;
}

function formatCompactMoney(value, isVi) {
  const locale = isVi ? "vi-VN" : "en-US";
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(
    Number(value) || 0
  );
}

const clamp = (value) => Math.max(0, Math.min(100, Number(value) || 0));

function getStatusLabel(status, isVi) {
  const key = String(status || "").toLowerCase();
  const map = isVi
    ? {
        active: "Hoạt động",
        inactive: "Ngừng hoạt động",
        maintenance: "Bảo trì",
        suspended_new_bookings: "Ngưng nhận đặt mới",
      }
    : {
        active: "Active",
        inactive: "Inactive",
        maintenance: "Maintenance",
        suspended_new_bookings: "Bookings Suspended",
      };
  return map[key] || status || "—";
}

function exportFacilities(facilities, isVi) {
  const cell = (value) => `"${String(value ?? "").replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const headers = isVi
    ? ["Mã cơ sở", "Tên cơ sở", "Thành phố", "Trạng thái", "Tổng ô kho", "Đang thuê", "Đã đặt chỗ", "Còn trống", "Tỷ lệ lấp đầy (%)"]
    : ["Facility Code", "Facility Name", "City", "Status", "Total Units", "Occupied", "Reserved", "Available", "Occupancy Rate (%)"];
  const rows = [
    headers,
    ...facilities.map((item) => [
      item.facilityCode,
      item.facilityName,
      item.city,
      getStatusLabel(item.status, isVi),
      item.totalUnits,
      item.occupiedUnits,
      item.reservedUnits,
      item.availableUnits,
      item.occupancyRate,
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", rows.map((row) => row.map(cell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    })
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "facility-operations-report.csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SummaryCard({ label, value, detail, icon: Icon, to, linkLabel, badge, isVi }) {
  return (
    <article className="reference-card reference-summary">
      <p className="reference-card-label">{label}</p>
      <div className="reference-summary-value">
        <strong>{formatValue(value, null, isVi)}</strong>
        {badge && <span className="reference-lime whitespace-nowrap">{badge}</span>}
      </div>
      <span className="reference-summary-icon">
        <Icon size={22} strokeWidth={1.8} />
      </span>
      <p className="reference-muted">{detail}</p>
      <Link className="reference-card-link" to={to}>
        <span>{linkLabel}</span>
        <ArrowRight size={15} strokeWidth={2} />
      </Link>
    </article>
  );
}

function OccupancyChart({ occupancy }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const segments = [
    [tr("Đang thuê", "Occupied"), occupancy.occupiedUnits, "#2563eb"], // Royal Blue
    [tr("Còn trống", "Available"), occupancy.availableUnits, "#94a3b8"], // Slate Gray
    [tr("Đã đặt chỗ", "Reserved"), occupancy.reservedUnits, "#f59e0b"], // Amber
    [tr("Bảo trì", "Maintenance"), occupancy.maintenanceUnits, "#f43f5e"], // Rose
  ];
  const total = segments.reduce((sum, [, value]) => sum + Math.max(0, Number(value) || 0), 0);
  let offset = 0;

  return (
    <section className="reference-card reference-occupancy">
      <div className="reference-card-heading">
        <h2>{tr("Phân bổ ô kho", "Unit Distribution")}</h2>
        <span className="reference-pill whitespace-nowrap">{tr("Toàn hệ thống", "System-wide")}</span>
      </div>
      <div className="reference-ring-wrap">
        <svg
          className="reference-ring"
          viewBox="0 0 240 240"
          role="img"
          aria-label={tr(
            `Phân bổ ô kho. Tỷ lệ lấp đầy: ${formatValue(occupancy.systemOccupancyRate, "rate", isVi)}`,
            `Unit distribution. Occupancy rate: ${formatValue(occupancy.systemOccupancyRate, "rate", isVi)}`
          )}
        >
          <circle
            cx="120"
            cy="120"
            r="91"
            fill="none"
            className="stroke-slate-100 dark:stroke-slate-800"
            strokeWidth="26"
          />
          {segments.map(([label, value, color]) => {
            const share = total ? (Math.max(0, Number(value) || 0) / total) * 100 : 0;
            const start = offset;
            offset += share;
            return (
              share > 0 && (
                <circle
                  key={label}
                  cx="120"
                  cy="120"
                  r="91"
                  fill="none"
                  stroke={color}
                  strokeWidth="26"
                  pathLength="100"
                  strokeDasharray={`${Math.max(0, share - 0.8)} ${100 - Math.max(0, share - 0.8)}`}
                  strokeDashoffset={-start}
                  transform="rotate(-90 120 120)"
                />
              )
            );
          })}
        </svg>
        <div className="reference-ring-center">
          <strong>{formatValue(occupancy.totalStorageUnits, null, isVi)}</strong>
          <span className="reference-lime whitespace-nowrap">
            {formatValue(occupancy.systemOccupancyRate, "rate", isVi)} {tr("đang thuê", "occupied")}
          </span>
        </div>
      </div>
      <div className="reference-ring-legend">
        {segments.map(([label, value, color]) => (
          <div key={label}>
            <span style={{ background: color }} />
            <span>{label}</span>
            <strong>{formatValue(value, null, isVi)}</strong>
          </div>
        ))}
      </div>
      <div className="reference-ring-total">
        <span>{tr("Tổng số cơ sở", "Total Facilities")}</span>
        <strong>{formatValue(occupancy.totalFacilities, null, isVi)}</strong>
      </div>
    </section>
  );
}

export default function AdminDashboard() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const reload = useCallback(() => {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let active = true;
    operationsApi
      .getDashboardOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((err) => {
        if (active) setError(err.message || tr("Không thể tải chỉ số tổng quan.", "Failed to load dashboard metrics."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey, tr]);

  useEffect(() => {
    window.addEventListener("admin-data-changed", reload);
    return () => window.removeEventListener("admin-data-changed", reload);
  }, [reload]);

  const revenue = overview?.revenueKpi || {};
  const occupancy = overview?.occupancyKpi || {};
  const users = overview?.userKpi || {};
  const facilities = (overview?.facilityBreakdown || []).filter((item) =>
    [item.facilityName, item.facilityCode, item.city].some((value) =>
      String(value || "").toLowerCase().includes(query.trim().toLowerCase())
    )
  );

  const revenueMax = Math.max(revenue.lastMonthRevenue || 0, revenue.thisMonthRevenue || 0, 1);
  const growth =
    revenue.lastMonthRevenue > 0 && revenue.thisMonthRevenue != null
      ? ((revenue.thisMonthRevenue - revenue.lastMonthRevenue) / revenue.lastMonthRevenue) * 100
      : null;
  const ready = !loading && !error && Boolean(overview);

  return (
    <div className="reference-dashboard max-w-7xl mx-auto">
      {/* Top Toolbar */}
      <div className="reference-toolbar">
        <div>
          <h1>{tr("Tổng quan vận hành", "Operations Overview")}</h1>
          <p className="reference-muted mt-0.5">
            {tr(
              "Tổng quan hệ thống, xu hướng doanh thu và công suất kho trên toàn chuỗi.",
              "System overview, revenue trends, and facility capacity across the enterprise."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <label className="reference-search">
            <Search size={16} strokeWidth={1.8} className="text-slate-400" />
            <input
              type="search"
              aria-label={tr("Tìm kiếm cơ sở", "Search facility")}
              placeholder={tr("Tìm kiếm cơ sở...", "Search facilities...")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button
            className="reference-outline-button whitespace-nowrap"
            type="button"
            disabled={!ready || !facilities.length}
            onClick={() => exportFacilities(facilities, isVi)}
          >
            <Upload size={14} />
            <span>{tr("Xuất CSV", "Export CSV")}</span>
          </button>
          <button
            className="reference-outline-button whitespace-nowrap"
            type="button"
            disabled={!ready}
            onClick={() => window.print()}
          >
            <Download size={14} />
            <span>{tr("In", "Print")}</span>
          </button>
          <button
            className="reference-refresh"
            type="button"
            disabled={loading}
            onClick={reload}
            aria-label={error ? tr("Thử tải lại dữ liệu", "Retry loading data") : tr("Làm mới dữ liệu", "Refresh data")}
            title={tr("Làm mới dữ liệu", "Refresh data")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {loading && (
        <div role="status" aria-live="polite">
          <p className="reference-muted mb-4">{tr("Đang tải dữ liệu...", "Loading data...")}</p>
          <div className="reference-overview-grid">
            {[1, 2, 3].map((id) => (
              <div className="admin-skeleton h-80 rounded-xl" key={id} />
            ))}
          </div>
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="reference-error">
          <TriangleAlert size={20} />
          <div>
            <strong>{tr("Không thể tải trang tổng quan", "Unable to load dashboard")}</strong>
            <p>{error}</p>
            <button type="button" onClick={reload}>
              {tr("Thử lại", "Retry")}
            </button>
          </div>
        </div>
      )}

      {ready && (
        <>
          {/* Top 3 KPI Cards */}
          <div className="reference-overview-grid">
            <div className="reference-summary-stack">
              <SummaryCard
                label={tr("Tổng khách hàng", "Total Customers")}
                value={users.totalCustomers}
                detail={tr(
                  `${formatValue(users.totalUsers, null, isVi)} tài khoản · ${formatValue(users.totalStaff, null, isVi)} nhân viên`,
                  `${formatValue(users.totalUsers, null, isVi)} accounts · ${formatValue(users.totalStaff, null, isVi)} staff`
                )}
                icon={Users}
                to="/ops-reports"
                linkLabel={tr("Xem báo cáo hệ thống", "View System Reports")}
                isVi={isVi}
              />
              <SummaryCard
                label={tr("Tổng số ô kho", "Total Storage Units")}
                value={occupancy.totalStorageUnits}
                detail={tr(
                  `${formatValue(occupancy.totalFacilities, null, isVi)} cơ sở toàn hệ thống`,
                  `${formatValue(occupancy.totalFacilities, null, isVi)} facilities network-wide`
                )}
                icon={Building2}
                to="/ops-facilities"
                linkLabel={tr("Xem tất cả cơ sở", "View All Facilities")}
                badge={tr(
                  `${formatValue(occupancy.availableUnits, null, isVi)} trống`,
                  `${formatValue(occupancy.availableUnits, null, isVi)} available`
                )}
                isVi={isVi}
              />
            </div>

            {/* Revenue Card (Royal Blue accent) */}
            <section className="reference-card reference-revenue">
              <div className="reference-card-heading">
                <h2>{tr("Doanh thu tháng này", "Revenue This Month")}</h2>
                <span className="reference-chart-icon">
                  <ChartNoAxesCombined size={20} strokeWidth={1.8} />
                </span>
              </div>
              <strong
                className="reference-revenue-value"
                title={formatValue(revenue.thisMonthRevenue, "money", isVi)}
              >
                {formatValue(revenue.thisMonthRevenue, "money", isVi)}
              </strong>
              <div className="reference-growth">
                {growth !== null ? (
                  <span className={`${growth >= 0 ? "reference-lime" : "reference-negative"} whitespace-nowrap`}>
                    {growth > 0 ? "+" : ""}
                    {formatValue(growth, "rate", isVi)} <ArrowUpRight size={12} />
                  </span>
                ) : (
                  <span className="reference-muted">{tr("Chưa có dữ liệu so sánh", "No baseline")}</span>
                )}
                {growth !== null && (
                  <span className="reference-muted">{tr("so với tháng trước", "vs last month")}</span>
                )}
              </div>
              <div className="reference-chart-legend">
                <span>
                  <i className="reference-solid-key" />
                  {tr("Tháng này", "This month")}
                </span>
                <span>
                  <i className="reference-stripe-key" />
                  {tr("Tháng trước", "Last month")}
                </span>
              </div>
              <div
                className="reference-revenue-chart"
                role="img"
                aria-label={tr(
                  `Doanh thu tháng trước: ${formatValue(revenue.lastMonthRevenue, "money", isVi)}. Doanh thu tháng này: ${formatValue(revenue.thisMonthRevenue, "money", isVi)}.`,
                  `Previous month revenue: ${formatValue(revenue.lastMonthRevenue, "money", isVi)}. This month revenue: ${formatValue(revenue.thisMonthRevenue, "money", isVi)}.`
                )}
              >
                <div className="reference-chart-axis">
                  {[1, 0.75, 0.5, 0.25, 0].map((fraction) => (
                    <span key={fraction}>
                      {formatCompactMoney((revenueMax === 1 ? 0 : revenueMax) * fraction, isVi)}
                    </span>
                  ))}
                </div>
                <div className="reference-chart-columns">
                  {[
                    [tr("Tháng trước", "Last month"), revenue.lastMonthRevenue, "striped"],
                    [tr("Tháng này", "This month"), revenue.thisMonthRevenue, "solid"],
                  ].map(([label, value, kind]) => (
                    <div key={kind} className="reference-chart-column">
                      <div className="reference-bar-space">
                        <div
                          className={`reference-vertical-bar ${kind}`}
                          style={{ height: `${clamp(((value || 0) / revenueMax) * 100)}%` }}
                        >
                          <span>{value == null ? "—" : formatCompactMoney(value, isVi)}</span>
                        </div>
                      </div>
                      <span className="reference-month-label">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="reference-revenue-foot">
                <span>{tr("Tổng doanh thu toàn chuỗi", "Total Corporate Revenue")}</span>
                <strong>{formatValue(revenue.totalRevenue, "money", isVi)}</strong>
              </div>
            </section>

            {/* Occupancy Donut Chart */}
            <OccupancyChart occupancy={occupancy} />
          </div>

          {/* Consolidated 100% Full-Width Facility Overview Table with Inline Progress Bars */}
          <div className="reference-details-grid">
            <section className="reference-card reference-table-card">
              <div className="reference-card-heading">
                <div>
                  <h2>{tr("Tổng quan cơ sở", "Facility Overview")}</h2>
                  <p className="reference-muted">
                    {tr(
                      "Theo dõi sức chứa cơ sở, tỷ lệ lấp đầy theo thời gian thực và trạng thái vận hành.",
                      "Monitor facility capacity, real-time occupancy rates, and operational status."
                    )}
                  </p>
                </div>
                <Link
                  className="reference-pill reference-view-all hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
                  to="/ops-facilities"
                >
                  {tr("Quản lý cơ sở", "Manage Facilities")} <ArrowRight size={14} />
                </Link>
              </div>

              <div className="reference-table-scroll overflow-x-auto">
                <table className="reference-table">
                  <thead>
                    <tr>
                      <th scope="col">{tr("Cơ sở", "Facility")}</th>
                      <th scope="col">{tr("Thành phố", "City")}</th>
                      <th scope="col" className="whitespace-nowrap">{tr("Tổng ô", "Total Units")}</th>
                      <th scope="col" className="whitespace-nowrap">{tr("Đang thuê", "Occupied")}</th>
                      <th scope="col" className="whitespace-nowrap">{tr("Còn trống", "Available")}</th>
                      <th scope="col" className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                      <th scope="col" className="min-w-[180px] whitespace-nowrap">
                        {tr("Tỷ lệ lấp đầy", "Occupancy Rate")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {facilities.map((facility) => {
                      const rate = Number(facility.occupancyRate) || 0;
                      const occupied = Number(facility.occupiedUnits) || 0;
                      const total = Number(facility.totalUnits) || 0;
                      const statusKey = String(facility.status || "").toLowerCase();
                      return (
                        <tr key={facility.facilityId}>
                          <td>
                            <div className="reference-facility-name">
                              <span className="reference-facility-thumb">
                                <Building2 size={16} strokeWidth={1.8} />
                              </span>
                              <div>
                                <strong>{facility.facilityName || "—"}</strong>
                                <small>{facility.facilityCode || "—"}</small>
                              </div>
                            </div>
                          </td>
                          <td>{facility.city || "—"}</td>
                          <td>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatValue(facility.totalUnits, null, isVi)}
                            </span>
                          </td>
                          <td>
                            <span className="text-blue-600 dark:text-blue-400 font-semibold">
                              {formatValue(facility.occupiedUnits, null, isVi)}
                            </span>
                          </td>
                          <td>
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              {formatValue(facility.availableUnits, null, isVi)}
                            </span>
                          </td>
                          <td>
                            <span className={`reference-status whitespace-nowrap ${statusKey}`}>
                              {getStatusLabel(facility.status, isVi)}
                            </span>
                          </td>
                          <td>
                            {/* Modern Inline Occupancy Progress Bar */}
                            <div className="flex items-center gap-3">
                              <div className="h-2 w-28 sm:w-36 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200/60 dark:border-slate-700">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    rate >= 80 ? "bg-amber-500" : rate > 0 ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
                                  }`}
                                  style={{ width: `${clamp(rate)}%` }}
                                />
                              </div>
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {formatValue(rate, "rate", isVi)}
                                <span className="ml-1 text-[10px] font-normal text-slate-400 dark:text-slate-500">
                                  ({occupied}/{total})
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {!facilities.length && (
                <div className="admin-empty py-8 text-center">
                  <Boxes size={28} className="mx-auto text-slate-400 mb-2" />
                  <strong className="block text-slate-800 dark:text-slate-100">
                    {query
                      ? tr("Không tìm thấy cơ sở phù hợp", "No matching facilities found")
                      : tr("Chưa có cơ sở nào được đăng ký", "No facilities registered")}
                  </strong>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {query
                      ? tr(
                          "Thử tìm kiếm với tên, mã cơ sở hoặc thành phố khác.",
                          "Try searching with a different name, code, or city."
                        )
                      : tr(
                          "Danh sách cơ sở sẽ hiển thị tại đây sau khi được cấu hình.",
                          "Facility records will appear here once configured."
                        )}
                  </p>
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 underline cursor-pointer"
                    >
                      {tr("Xóa từ khóa tìm kiếm", "Clear search")}
                    </button>
                  )}
                </div>
              )}

              <div className="reference-table-footer">
                <span>
                  {tr(
                    `Hiển thị ${facilities.length} / ${overview.facilityBreakdown.length} cơ sở toàn hệ thống`,
                    `Showing ${facilities.length} / ${overview.facilityBreakdown.length} facilities network-wide`
                  )}
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {tr(
                    `${formatValue(users.activeRentals, null, isVi)} hợp đồng thuê đang hiệu lực`,
                    `${formatValue(users.activeRentals, null, isVi)} active rental agreements`
                  )}
                </span>
              </div>
            </section>
          </div>

          {/* Group 7: System-Wide Peak Access Hours & Staffing Analytics */}
          <div className="mt-6">
            <PeakAccessHoursPanel
              mode="operations"
              defaultFacilityId=""
              showShiftCta={true}
              title={tr(
                "Giờ cao điểm toàn chuỗi & Đối chiếu nhân sự trực",
                "Network-Wide Peak Access Hours & Staffing Coverage"
              )}
            />
          </div>
        </>
      )}
    </div>
  );
}
