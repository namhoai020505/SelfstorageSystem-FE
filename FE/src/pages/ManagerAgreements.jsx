import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import { TableSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";
import { Link } from "react-router-dom";
import { X, ExternalLink, Clock, FileText, ShieldAlert } from "lucide-react";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { formatStatusToEnglish, formatVnd } from "../lib/utils";
import PAGINATION from "../constants/pagination";

function formatDate(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(isVi ? "vi-VN" : "en-US");
}

function formatDateTime(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const locale = isVi ? "vi-VN" : "en-US";
  const time = date.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  });
  const d = date.toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
  return `${time} · ${d}`;
}

function getAgreementStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  const map = {
    active: isVi ? "Hiệu lực" : "Active",
    overdue: isVi ? "Quá hạn" : "Overdue",
    delinquent: isVi ? "Nợ quá hạn" : "Delinquent",
    terminated: isVi ? "Đã thanh lý" : "Terminated",
    cancelled: isVi ? "Đã hủy" : "Cancelled",
    pending: isVi ? "Chờ xử lý" : "Pending",
    pending_payment: isVi ? "Chờ thanh toán" : "Pending Payment",
    paid: isVi ? "Đã thanh toán" : "Paid",
    unpaid: isVi ? "Chưa thanh toán" : "Unpaid",
    completed: isVi ? "Hoàn tất" : "Completed",
    expired: isVi ? "Hết hạn" : "Expired",
  };
  return map[s] || formatStatusToEnglish(status);
}

function getStatusBadgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "active") return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (s === "overdue" || s === "delinquent") return "bg-rose-50 text-rose-700 border border-rose-200";
  if (s === "terminated" || s === "cancelled") return "bg-slate-100 text-slate-700 border border-slate-200";
  if (s === "pending") return "bg-amber-50 text-amber-700 border border-amber-200";
  return "bg-slate-50 text-slate-600 border border-slate-200";
}

function ManagerAgreements() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  async function load() {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const page = await managerService.getAgreements(facilityId, {
        status: status || undefined,
        search: search || undefined,
        pageSize: PAGINATION.MAX_PAGE_SIZE,
      });
      setAgreements(page?.items ?? []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hợp đồng.", "Failed to load agreements list."));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!facilityLoading && !facilityId) { setLoading(false); } else if (facilityId) { load(); }
  }, [facilityId, status, facilityLoading]);

  async function openDetail(id) {
    setDetailId(id);
    setDetail(null);
    setLoadingDetail(true);
    try {
      setDetail(await managerService.getAgreementDetail(id));
    } catch (err) {
      setError(err?.message || tr("Không thể tải chi tiết hợp đồng.", "Failed to load agreement details."));
    } finally {
      setLoadingDetail(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900">{t("manager.agreements", tr("Quản lý hợp đồng thuê", "Rental Agreements"))}</h1>
        <p className="text-xs text-slate-500">
          {tr("Giám sát thông tin hợp đồng, thời hạn thuê, bảng giá và nội quy kho", "Monitor rental contracts, lease terms, rates, and facility rules")}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-none">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") load(); }}
            onBlur={load}
            placeholder={tr("Tìm theo mã hợp đồng / khách hàng...", "Search agreement # / customer...")}
            className="w-64 rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <SelectDropdown
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">{t("manager.all_statuses", tr("Tất cả trạng thái", "All Statuses"))}</option>
            <option value="active">{t("status.active", tr("Hiệu lực", "Active"))}</option>
            <option value="overdue">{t("status.overdue", tr("Quá hạn", "Overdue"))}</option>
            <option value="terminated">{t("status.terminated", tr("Đã thanh lý", "Terminated"))}</option>
            <option value="cancelled">{tr("Đã hủy", "Cancelled")}</option>
          </SelectDropdown>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-800/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <th className="px-3 py-3 whitespace-nowrap">{tr("Mã hợp đồng", "Agreement #")}</th>
                <th className="px-3 py-3 whitespace-nowrap">{t("common.customer", tr("Khách hàng", "Customer"))}</th>
                <th className="px-3 py-3 whitespace-nowrap">{t("common.unit", tr("Ô kho", "Unit"))}</th>
                <th className="px-3 py-3 whitespace-nowrap">{tr("Thời hạn", "Term")}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{tr("Giá thuê / tháng", "Rent / Mo")}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{tr("Công nợ", "Balance")}</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-0">
                      <TableSkeleton rows={5} columns={8} />
                    </td>
                  </tr>
                ) : agreements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-4">
                      <EmptyState
                        icon="description"
                        title={tr("Không có hợp đồng nào", "No agreements found")}
                        description={tr(
                          "Hiện chưa có hợp đồng thuê nào phù hợp với bộ lọc tìm kiếm tại cơ sở này.",
                          "No rental agreements match your current filters at this facility."
                        )}
                      />
                    </td>
                  </tr>
              ) : (
                agreements.map((agreement) => (
                  <tr key={agreement.id} className="text-slate-700 transition hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{agreement.agreementNo}</td>
                    <td className="px-4 py-3">{agreement.customerName}</td>
                    <td className="px-4 py-3 font-mono font-medium text-slate-700 whitespace-nowrap">{agreement.unitCode || "—"}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatDate(agreement.startDate, isVi)} → {formatDate(agreement.endDate, isVi)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap">{formatVnd(agreement.monthlyRent)}</td>
                    <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${agreement.outstandingBalance > 0 ? "text-red-600 font-bold" : "text-slate-500 font-normal"}`}>
                      {formatVnd(agreement.outstandingBalance)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-medium ${getStatusBadgeClass(agreement.status)}`}>
                        {getAgreementStatusLabel(agreement.status, isVi)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(agreement.id)}
                          className="whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                        >
                          {tr("Xem nhanh", "Quick View")}
                        </button>
                        <Link
                          to={`/manager-agreements/${agreement.id}`}
                          className="whitespace-nowrap rounded-md bg-blue-50 border border-blue-200 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 transition"
                          title={tr("Trang chi tiết hợp đồng", "Open full agreement details")}
                        >
                          {tr("Chi tiết", "Details")}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick View Modal (NO emergency reassignment button) */}
      {detailId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 mb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <FileText className="text-blue-600" size={20} />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {tr("Hợp đồng:", "Agreement:")} {detail?.agreementNo || detailId}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {detail?.createdAt
                      ? `${tr("Lập lúc:", "Created:")} ${formatDateTime(detail.createdAt, isVi)}`
                      : tr("Hồ sơ hợp đồng lưu trữ", "Archived agreement record")}
                  </p>
                </div>
                {detail?.status && (
                  <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold ${getStatusBadgeClass(detail.status)}`}>
                    {getAgreementStatusLabel(detail.status, isVi)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  setDetail(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                aria-label={tr("Đóng hộp thoại", "Close modal")}
              >
                <X size={18} />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <span className="material-symbols-outlined animate-spin text-[24px] text-blue-600">
                  progress_activity
                </span>
                <span>{tr("Đang tải thông tin hợp đồng...", "Loading agreement details...")}</span>
              </div>
            ) : detail ? (
              <div className="space-y-4 text-xs">
                {/* Milestone Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px]">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{tr("Thời điểm tạo", "Created At")}</span>
                    <strong className="text-slate-800">{formatDateTime(detail.createdAt, isVi)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{tr("Ký kết", "Signed At")}</span>
                    <strong className="text-slate-800">{formatDateTime(detail.signedAt || detail.createdAt, isVi)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{tr("Thời hạn thuê", "Lease Term")}</span>
                    <strong className="text-slate-800">{formatDate(detail.startDate, isVi)} → {formatDate(detail.endDate, isVi)}</strong>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t("common.customer", tr("Khách hàng", "Customer"))}</div>
                    <div className="mt-0.5 font-bold text-slate-900">{detail.customerName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{detail.customerEmail || "—"}</div>
                    <div className="text-[11px] text-slate-500">{detail.customerPhone || "—"}</div>
                  </div>

                  <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{tr("Ô kho & Cơ sở", "Unit & Facility")}</div>
                    <div className="mt-0.5 font-mono font-black text-slate-900 text-sm">
                      {detail.unitCode ? tr(`Kho ${detail.unitCode}`, `Unit ${detail.unitCode}`) : tr("Chưa gán kho", "Unassigned")}
                    </div>
                    <div className="text-[11px] text-slate-600">{detail.unitTypeName || tr("Tiêu chuẩn", "Standard")}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {detail.facilityName || tr(`Cơ sở #${detail.facilityId || ""}`, `Facility #${detail.facilityId || ""}`)}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{tr("Tài chính & Tiền cọc", "Rent & Deposit")}</div>
                    <div className="mt-0.5 font-bold text-slate-900">{formatVnd(detail.monthlyRent)}/{tr("tháng", "mo")}</div>
                    <div className="text-[11px] text-emerald-700">{tr("Cọc:", "Deposit:")} {formatVnd(detail.depositAmount)}</div>
                    <div className={`text-[11px] font-bold ${detail.totalDebt > 0 ? "text-rose-600" : "text-slate-500 font-normal"}`}>
                      {tr("Nợ:", "Balance:")} {formatVnd(detail.totalDebt || 0)}
                    </div>
                  </div>
                </div>

                {/* Invoices List */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    {tr("Lịch sử hóa đơn", "Invoice History")} ({detail.invoices?.length || 0})
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {(detail.invoices ?? []).length === 0 ? (
                      <p className="text-xs text-slate-400 italic">{tr("Không có hóa đơn ghi nhận.", "No invoices recorded.")}</p>
                    ) : (
                      detail.invoices.map((invoice) => (
                        <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/50 p-2 text-xs">
                          <span className="font-mono font-semibold text-slate-800">
                            {invoice.invoiceNo} <span className="font-normal text-slate-400">· {tr("Hạn", "Due")} {formatDate(invoice.dueDate, isVi)}</span>
                          </span>
                          <span className="font-bold text-slate-900">
                            {formatVnd(invoice.paidAmount)} / {formatVnd(invoice.totalAmount)}
                            <span className="ml-2 font-semibold text-[10px] text-slate-500">({getAgreementStatusLabel(invoice.status, isVi)})</span>
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Stored Inventory Items */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    {tr("Danh mục đồ vật khai báo", "Declared Stored Items")} ({detail.storedItems?.length || 0})
                  </div>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {(detail.storedItems ?? []).length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        {tr("Khách hàng chưa khai báo danh mục đồ vật chi tiết.", "Customer has not declared itemized inventory yet.")}
                      </p>
                    ) : (
                      detail.storedItems.map((item) => (
                        <div key={item.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-2 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-800">{item.itemName}</span>
                            <span className="ml-2 text-slate-500 text-[11px]">×{item.quantity} · {item.category}</span>
                          </div>
                          <span className="whitespace-nowrap text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {tr("Rủi ro:", "Risk:")} {item.riskClassification || tr("Không", "None")}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Quick Rules Snapshot */}
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-blue-900 flex items-start gap-2.5">
                  <ShieldAlert size={18} className="text-blue-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    <strong className="block font-bold text-blue-950">{tr("Nội quy lưu trữ cốt lõi:", "Core Storage Rules:")}</strong>
                    {tr(
                      "Nghiêm cấm lưu trữ chất dễ cháy nổ, bình gas, vũ khí, hàng lậu, động vật sống hoặc dùng ô kho làm nơi cư trú. Quá hạn thanh toán sau 01 ngày hệ thống sẽ tạm dừng quyền mở cửa kho.",
                      "Strictly prohibited: flammables, gas cylinders, weapons, contraband, live animals, or using units as living space. Access is suspended automatically after 1 day overdue."
                    )}
                  </div>
                </div>

                {/* Link to Full Detail Page */}
                <div className="pt-2 border-t border-slate-100">
                  <Link
                    to={`/manager-agreements/${detail.id}`}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 text-xs shadow-xs transition cursor-pointer"
                  >
                    <span>{tr("Xem toàn bộ hợp đồng, điều khoản & nội quy chi tiết", "View Full Agreement, Terms & Facility Rules")}</span>
                    <ExternalLink size={15} />
                  </Link>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-400">{tr("Không có dữ liệu hợp đồng.", "No agreement data available.")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ManagerAgreements;
