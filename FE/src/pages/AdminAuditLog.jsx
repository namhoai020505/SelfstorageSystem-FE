import DatePicker from "@/components/ui/date-picker";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { Fragment, useEffect, useState } from "react";
import {
  History,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  ShieldAlert,
  LogIn,
} from "lucide-react";
import AuditChangeDetails from "../components/AuditChangeDetails";
import adminAuditLogService from "../api/adminAuditLogService";
import { isValidDateRange } from "../lib/validators";
import PAGINATION from "../constants/pagination";

const ENTITY_OPTIONS = [
  { value: "", label: "Tất cả đối tượng" },
  { value: "Facility", label: "Cơ sở kho" },
  { value: "StorageUnit", label: "Ô kho lưu trữ" },
  { value: "User", label: "Tài khoản người dùng" },
  { value: "StaffFacilityAssignment", label: "Phân công nhân sự" },
  { value: "PolicyVersion", label: "Chính sách thuê (Policy)" },
  { value: "PriceRange", label: "Khung giá sàn–trần (PriceRange)" },
  { value: "FacilityRate", label: "Biểu giá cơ sở (FacilityRate)" },
  { value: "FeeRule", label: "Biểu phí hệ thống (FeeRule)" },
  { value: "Promotion", label: "Khuyến mãi (Promotion)" },
  { value: "RentalAgreement", label: "Hợp đồng thuê" },
  { value: "Reservation", label: "Đơn đặt chỗ" },
  { value: "SupportTicket", label: "Yêu cầu hỗ trợ" },
  { value: "Invoice", label: "Hóa đơn" },
  { value: "Payment", label: "Giao dịch thanh toán" },
];

const ACTION_OPTIONS = [
  { value: "", label: "Tất cả hành động" },
  { value: "Create", label: "Tạo mới" },
  { value: "Update", label: "Cập nhật" },
  { value: "Update_Status", label: "Đổi trạng thái" },
  { value: "Update_Roles", label: "Phân quyền / Đổi vai trò" },
  { value: "Assign_Staff", label: "Phân công nhân viên" },
  { value: "Revoke_Staff_Assignment", label: "Thu hồi phân công" },
  { value: "Delete", label: "Xóa dữ liệu" },
];

const LOGIN_RESULT_OPTIONS = [
  { value: "", label: "Tất cả kết quả" },
  { value: "succeeded", label: "Thành công (succeeded)" },
  { value: "failed", label: "Thất bại (failed)" },
  { value: "locked", label: "Bị khóa (locked)" },
  { value: "blocked", label: "Bị chặn (blocked)" },
];

const defaults = {
  EntityType: "",
  EntityId: "",
  Action: "",
  ActorUserId: "",
  SearchKeyword: "",
  FromDate: "",
  ToDate: "",
  PageSize: PAGINATION.TABLE_PAGE_SIZE,
};

const loginDefaults = {
  AttemptedEmail: "",
  Result: "",
  IsSuspiciousOnly: false,
  PageSize: PAGINATION.TABLE_PAGE_SIZE,
};

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium" });
function formatDate(value) {
  const date = new Date(value);
  return !value || Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}

export default function AdminAuditLog() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("audit"); // "audit" | "logins"

  // Audit logs state
  const [filters, setFilters] = useState(defaults);
  const [query, setQuery] = useState({ ...defaults, PageNumber: 1 });
  const [result, setResult] = useState(null);
  const [validation, setValidation] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [showDates, setShowDates] = useState(false);

  // Login histories state
  const [loginFilters, setLoginFilters] = useState(loginDefaults);
  const [loginQuery, setLoginQuery] = useState({ ...loginDefaults, PageNumber: 1 });
  const [loginResult, setLoginResult] = useState(null);

  const loading = result?.query !== query;
  const error = loading ? "" : result?.error;
  const data = loading || error ? null : result?.data;

  const loginLoading = loginResult?.query !== loginQuery;
  const loginError = loginLoading ? "" : loginResult?.error;
  const loginData = loginLoading || loginError ? null : loginResult?.data;

  useEffect(() => {
    if (activeTab !== "audit") return undefined;
    let active = true;
    adminAuditLogService.getLogs(query).then(
      (res) => {
        if (active) setResult({ query, data: res });
      },
      (err) => {
        if (active) setResult({ query, error: err.message || "Failed to load audit logs." });
      }
    );
    return () => {
      active = false;
    };
  }, [activeTab, query]);

  useEffect(() => {
    if (activeTab !== "logins") return undefined;
    let active = true;
    const apiParams = {
      PageNumber: loginQuery.PageNumber,
      PageSize: loginQuery.PageSize,
      ...(loginQuery.AttemptedEmail ? { AttemptedEmail: loginQuery.AttemptedEmail } : {}),
      ...(loginQuery.Result ? { Result: loginQuery.Result } : {}),
      ...(loginQuery.IsSuspiciousOnly ? { IsSuspiciousOnly: true } : {}),
    };
    adminAuditLogService.getLoginHistories(apiParams).then(
      (res) => {
        if (active) setLoginResult({ query: loginQuery, data: res });
      },
      (err) => {
        if (active) setLoginResult({ query: loginQuery, error: err.message || "Failed to load login histories." });
      }
    );
    return () => {
      active = false;
    };
  }, [activeTab, loginQuery]);

  function apply(event) {
    if (event) event.preventDefault();
    setValidation("");
    const next = { ...filters, PageNumber: 1 };

    const kw = (next.SearchKeyword || "").trim();
    if (kw) {
      next.SearchKeyword = kw;
      if (/^\d+$/.test(kw)) {
        next.EntityId = kw;
        next.ActorUserId = kw;
      } else {
        next.EntityId = kw;
        next.ActorUserId = "";
      }
    } else {
      next.SearchKeyword = "";
      next.EntityId = "";
      next.ActorUserId = "";
    }

    for (const key of ["FromDate", "ToDate"]) {
      if (!next[key]) continue;
      const date = new Date(next[key]);
      if (Number.isNaN(date.getTime())) {
        setValidation("Invalid date and time entered.");
        return;
      }
      next[key] = date.toISOString();
    }
    if (!isValidDateRange(next.FromDate, next.ToDate)) {
      setValidation("End date must be later than or equal to start date.");
      return;
    }

    setExpanded(null);
    setQuery(next);
  }

  function applyLoginFilters(event) {
    if (event) event.preventDefault();
    setLoginQuery({
      ...loginFilters,
      AttemptedEmail: (loginFilters.AttemptedEmail || "").trim(),
      PageNumber: 1,
    });
  }

  function changePage(page) {
    setExpanded(null);
    setQuery({ ...query, PageNumber: page });
  }

  const isCurrentLoading = activeTab === "audit" ? loading : loginLoading;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto">
      {/* Top Toolbar */}
      <div className="reference-toolbar mb-4">
        <div>
          <div className="flex items-center gap-3">
            <h1>{t("admin.audit_login_logs_title", "Audit & Login Logs")}</h1>
            {activeTab === "audit" && data && (
              <span className="reference-pill">{data.totalCount} events recorded</span>
            )}
            {activeTab === "logins" && loginData?.histories && (
              <span className="reference-pill">{loginData.histories.totalCount} login attempts</span>
            )}
          </div>
          <p className="reference-muted mt-0.5">
            System-wide audit trail for data mutations, security events, and login history monitoring.
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            className="reference-refresh"
            type="button"
            disabled={isCurrentLoading}
            onClick={() => {
              if (activeTab === "audit") {
                setExpanded(null);
                setQuery({ ...query });
              } else {
                setLoginQuery({ ...loginQuery });
              }
            }}
            aria-label="Refresh logs"
            title="Refresh logs"
          >
            <RefreshCw size={15} className={isCurrentLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Tab Switcher: Audit Logs vs Login Histories */}
      <div className="flex items-center gap-2 border-b border-slate-200 mb-5">
        <button
          type="button"
          onClick={() => setActiveTab("audit")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer ${
            activeTab === "audit"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <History size={14} />
          <span>Nhật ký kiểm toán (Audit Logs)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("logins")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer ${
            activeTab === "logins"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <LogIn size={14} />
          <span>Nhật ký đăng nhập (Login Histories)</span>
          {loginData?.summary?.suspiciousAttemptsCount > 0 && (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
              {loginData.summary.suspiciousAttemptsCount} cảnh báo
            </span>
          )}
        </button>
      </div>

      {activeTab === "audit" && (
        <>
          {/* Streamlined 1-Row Horizontal Filter Bar */}
          <form onSubmit={apply} className="reference-card mb-5 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Smart Search ID / Actor */}
              <div className="relative min-w-[200px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={filters.SearchKeyword}
                  onChange={(e) => setFilters({ ...filters, SearchKeyword: e.target.value })}
                  placeholder="Search ID, Actor, or keyword..."
                  className="reference-input !pl-9 text-xs"
                />
              </div>

              {/* Entity Type Dropdown */}
              <div className="w-52">
                <SelectDropdown
                  value={filters.EntityType}
                  onChange={(e) => setFilters({ ...filters, EntityType: e.target.value })}
                  className="reference-select text-xs"
                >
                  {ENTITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              {/* Action Dropdown */}
              <div className="w-52">
                <SelectDropdown
                  value={filters.Action}
                  onChange={(e) => setFilters({ ...filters, Action: e.target.value })}
                  className="reference-select text-xs"
                >
                  {ACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              {/* Date Toggle */}
              <button
                type="button"
                onClick={() => setShowDates((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  showDates || filters.FromDate || filters.ToDate
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Filter size={13} />
                <span>{t("common.date", "Thời gian")}</span>
              </button>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setFilters(defaults);
                    setValidation("");
                    setExpanded(null);
                    setQuery({ ...defaults, PageNumber: 1 });
                  }}
                  className="reference-button-secondary !py-1.5 !px-3 !text-xs"
                >
                  Reset
                </button>
                <button type="submit" className="reference-button-primary !py-1.5 !px-3.5 !text-xs">
                  Apply
                </button>
              </div>
            </div>

            {/* Expandable Date Filters */}
            {showDates && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 border-t border-slate-100 pt-3">
                <div>
                  <span className="mb-1 block text-xs font-semibold text-slate-600">{t("common.date", "Từ ngày")}</span>
                  <DatePicker
                    value={filters.FromDate}
                    onChange={(e) => setFilters({ ...filters, FromDate: e.target.value })}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-slate-600">Đến ngày</span>
                  <DatePicker
                    value={filters.ToDate}
                    onChange={(e) => setFilters({ ...filters, ToDate: e.target.value })}
                  />
                </div>
              </div>
            )}

            {validation && (
              <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">
                {validation}
              </p>
            )}
          </form>

          {/* Audit Log Table Card */}
          <section aria-busy={loading} className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <div>
                <h2>Nhật ký hoạt động hệ thống</h2>
                <p className="reference-muted">
                  {data ? `Hiển thị trang ${data.pageNumber} / ${data.totalPages} (Tổng số ${data.totalCount} sự kiện)` : "Đang tải dữ liệu nhật ký..."}
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="reference-error mx-5 my-4">
                <AlertTriangle size={20} />
                <div>
                  <strong>Error Loading Audit Events</strong>
                  <p>{error}</p>
                </div>
              </div>
            )}

            <div className="reference-table-scroll">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th scope="col">Mã sự kiện</th>
                    <th scope="col">Thời gian</th>
                    <th scope="col">Người thực hiện</th>
                    <th scope="col">Vai trò</th>
                    <th scope="col">Đối tượng</th>
                    <th scope="col">Mã ĐT</th>
                    <th scope="col">Hành động</th>
                    <th scope="col">Địa chỉ IP</th>
                    <th scope="col" className="text-right pr-6">Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-xs text-slate-400">
                        Đang tải danh sách nhật ký...
                      </td>
                    </tr>
                  ) : !data || data.items.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center">
                        <div className="admin-empty py-4">
                          <History size={32} className="mx-auto text-slate-400 mb-2" />
                          <strong className="block text-sm text-slate-900">Không tìm thấy sự kiện nhật ký nào</strong>
                          <p className="text-xs text-slate-500 mt-1">Không có hoạt động nào phù hợp với điều kiện lọc đã chọn.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    data.items.map((entry) => {
                      const actLower = String(entry.action || "").toLowerCase();
                      const actionStyle = actLower.includes("create")
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : actLower.includes("delete")
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-blue-50 text-blue-700 border-blue-200";

                      return (
                        <Fragment key={entry.id}>
                          <tr>
                            <td>
                              <span className="font-mono text-xs text-slate-500">#{entry.id}</span>
                            </td>
                            <td className="text-xs text-slate-600 whitespace-nowrap">
                              {formatDate(entry.occurredAt)}
                            </td>
                            <td>
                              <div className="font-semibold text-slate-900">{entry.actorEmail || "System"}</div>
                              <div className="text-[10px] text-slate-400 font-mono">ID: {entry.actorUserId ?? "—"}</div>
                            </td>
                            <td>
                              <span className="reference-pill !py-0.5 !px-2 !text-[10px]">
                                {entry.actorRole || "—"}
                              </span>
                            </td>
                            <td>
                              <span className="font-semibold text-slate-800">{entry.entityType || "—"}</span>
                            </td>
                            <td>
                              <span className="font-mono text-xs text-slate-600">{entry.entityId || "—"}</span>
                            </td>
                            <td>
                              <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${actionStyle}`}>
                                {entry.action === "ASSIGN_STAFF" ? "Phân công NV" :
                                 entry.action === "REVOKE_STAFF_ASSIGNMENT" ? "Thu hồi phân công" :
                                 entry.action === "UPDATE_ROLES" ? "Đổi vai trò" :
                                 entry.action === "UPDATE_STATUS" ? "Đổi trạng thái" :
                                 entry.action === "CREATE" ? "Tạo mới" :
                                 entry.action === "UPDATE" ? "Cập nhật" :
                                 entry.action === "DELETE" ? "Xóa" :
                                 (entry.action ?? "—")}
                              </span>
                            </td>
                            <td>
                              <span className="font-mono text-xs text-slate-500">
                                {entry.ipAddress === "::1" || entry.ipAddress === "127.0.0.1"
                                  ? "Nội bộ (Local)"
                                  : (entry.ipAddress || "—")}
                              </span>
                            </td>
                            <td className="text-right pr-6">
                              <button
                                type="button"
                                aria-expanded={expanded === entry.id}
                                aria-controls={`audit-detail-${entry.id}`}
                                onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}
                                className="reference-button-secondary !py-1 !px-2.5 !text-[11px]"
                              >
                                {expanded === entry.id ? (
                                  <>
                                    Thu gọn <ChevronUp size={12} />
                                  </>
                                ) : (
                                  <>
                                    Chi tiết <ChevronDown size={12} />
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                          {expanded === entry.id && (
                            <tr id={`audit-detail-${entry.id}`}>
                              <td colSpan={9} className="!p-0 border-b border-slate-200 bg-slate-50/70">
                                <AuditChangeDetails entry={entry} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {data && data.totalPages > 1 && (
              <div className="reference-pagination">
                <span>
                  Trang <strong>{data.pageNumber}</strong> / <strong>{data.totalPages}</strong> ({data.totalCount} sự kiện)
                </span>
                <div className="reference-pagination-buttons">
                  <button
                    type="button"
                    disabled={data.pageNumber <= 1 || loading}
                    onClick={() => changePage(data.pageNumber - 1)}
                    className="reference-button-secondary !py-1 !px-2 text-xs"
                  >
                    <ChevronLeft size={14} /> Trước
                  </button>
                  <button
                    type="button"
                    disabled={data.pageNumber >= data.totalPages || loading}
                    onClick={() => changePage(data.pageNumber + 1)}
                    className="reference-button-secondary !py-1 !px-2 text-xs"
                  >
                    Sau <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {activeTab === "logins" && (
        <>
          {/* Security Summary Strip */}
          {loginData?.summary && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-5">
              <div className="reference-card p-4">
                <span className="text-[11px] font-semibold uppercase text-slate-500">Tổng lượt đăng nhập</span>
                <strong className="mt-1 block text-2xl font-bold text-slate-900">{loginData.summary.totalAttempts}</strong>
              </div>
              <div className="reference-card p-4">
                <span className="text-[11px] font-semibold uppercase text-emerald-600">Thành công</span>
                <strong className="mt-1 block text-2xl font-bold text-emerald-700">{loginData.summary.succeededAttempts}</strong>
              </div>
              <div className="reference-card p-4">
                <span className="text-[11px] font-semibold uppercase text-amber-600">Thất bại / Khóa</span>
                <strong className="mt-1 block text-2xl font-bold text-amber-700">
                  {(loginData.summary.failedAttempts || 0) + (loginData.summary.lockedAttempts || 0)}
                </strong>
              </div>
              <div className="reference-card p-4">
                <span className="text-[11px] font-semibold uppercase text-rose-600 flex items-center gap-1">
                  <ShieldAlert size={13} /> Đáng ngờ (Suspicious)
                </span>
                <strong className="mt-1 block text-2xl font-bold text-rose-700">{loginData.summary.suspiciousAttemptsCount}</strong>
              </div>
            </div>
          )}

          {/* Login Histories Filter Bar */}
          <form onSubmit={applyLoginFilters} className="reference-card mb-5 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={loginFilters.AttemptedEmail}
                  onChange={(e) => setLoginFilters({ ...loginFilters, AttemptedEmail: e.target.value })}
                  placeholder="Tìm theo email đăng nhập..."
                  className="reference-input !pl-9 text-xs"
                />
              </div>

              <div className="w-52">
                <SelectDropdown
                  value={loginFilters.Result}
                  onChange={(e) => setLoginFilters({ ...loginFilters, Result: e.target.value })}
                  className="reference-select text-xs"
                >
                  {LOGIN_RESULT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loginFilters.IsSuspiciousOnly}
                  onChange={(e) =>
                    setLoginFilters({ ...loginFilters, IsSuspiciousOnly: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Chỉ hiện cảnh báo đáng ngờ</span>
              </label>

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setLoginFilters(loginDefaults);
                    setLoginQuery({ ...loginDefaults, PageNumber: 1 });
                  }}
                  className="reference-button-secondary !py-1.5 !px-3 !text-xs"
                >
                  Reset
                </button>
                <button type="submit" className="reference-button-primary !py-1.5 !px-3.5 !text-xs">
                  Apply
                </button>
              </div>
            </div>
          </form>

          {/* Login Histories Table */}
          <section aria-busy={loginLoading} className="reference-card reference-table-card">
            <div className="reference-card-heading">
              <div>
                <h2>Lịch sử đăng nhập & Cảnh báo bảo mật</h2>
                <p className="reference-muted">
                  {loginData?.histories
                    ? `Trang ${loginData.histories.pageNumber} / ${Math.max(1, loginData.histories.totalPages)} (Tổng ${loginData.histories.totalCount} bản ghi)`
                    : "Đang tải nhật ký đăng nhập..."}
                </p>
              </div>
            </div>

            {loginError && (
              <div role="alert" className="reference-error mx-5 my-4">
                <AlertTriangle size={20} />
                <div>
                  <strong>Error Loading Login Histories</strong>
                  <p>{loginError}</p>
                </div>
              </div>
            )}

            <div className="reference-table-scroll">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th scope="col">Thời gian</th>
                    <th scope="col">Email đăng nhập</th>
                    <th scope="col">Kết quả</th>
                    <th scope="col">Địa chỉ IP</th>
                    <th scope="col">Cảnh báo</th>
                    <th scope="col">Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {loginLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                        Đang tải lịch sử đăng nhập...
                      </td>
                    </tr>
                  ) : !loginData?.histories?.items?.length ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                        Không có dữ liệu lịch sử đăng nhập phù hợp.
                      </td>
                    </tr>
                  ) : (
                    loginData.histories.items.map((item) => (
                      <tr key={item.id}>
                        <td className="text-xs text-slate-600 whitespace-nowrap">{formatDate(item.occurredAt)}</td>
                        <td>
                          <span className="font-mono text-xs font-semibold text-slate-900">{item.attemptedEmail || "—"}</span>
                        </td>
                        <td>
                          <span
                            className={`reference-status ${
                              item.result === "succeeded" ? "active" : "maintenance"
                            }`}
                          >
                            {item.result}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-xs text-slate-500">
                            {item.ipAddress === "::1" || item.ipAddress === "127.0.0.1"
                              ? "Nội bộ (Local)"
                              : (item.ipAddress || "—")}
                          </span>
                        </td>
                        <td>
                          <span className={`reference-badge ${item.isSuspicious ? "red" : "gray"}`}>
                            {item.isSuspicious ? "Suspicious" : "Normal"}
                          </span>
                        </td>
                        <td className="text-xs text-slate-500">{item.suspiciousReason || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {loginData?.histories && loginData.histories.totalPages > 1 && (
              <div className="reference-pagination">
                <span>
                  Trang <strong>{loginData.histories.pageNumber}</strong> /{" "}
                  <strong>{loginData.histories.totalPages}</strong> ({loginData.histories.totalCount} bản ghi)
                </span>
                <div className="reference-pagination-buttons">
                  <button
                    type="button"
                    disabled={loginData.histories.pageNumber <= 1 || loginLoading}
                    onClick={() => setLoginQuery({ ...loginQuery, PageNumber: loginQuery.PageNumber - 1 })}
                    className="reference-button-secondary !py-1 !px-2 text-xs"
                  >
                    <ChevronLeft size={14} /> Trước
                  </button>
                  <button
                    type="button"
                    disabled={loginData.histories.pageNumber >= loginData.histories.totalPages || loginLoading}
                    onClick={() => setLoginQuery({ ...loginQuery, PageNumber: loginQuery.PageNumber + 1 })}
                    className="reference-button-secondary !py-1 !px-2 text-xs"
                  >
                    Sau <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
