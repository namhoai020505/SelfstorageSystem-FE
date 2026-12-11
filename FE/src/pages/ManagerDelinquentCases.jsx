import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { TableSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { formatVnd } from "../lib/utils";

function formatDateTime(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(isVi ? "vi-VN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function parseActionDetails(details) {
  if (!details) return "";
  try {
    const parsed = typeof details === "string" ? JSON.parse(details) : details;
    if (parsed && typeof parsed === "object") {
      const note = parsed.note ?? parsed.details ?? "";
      return typeof note === "string" ? note.trim() : "";
    }
    return String(details).trim();
  } catch {
    if (typeof details === "string" && details.startsWith("{") && details.endsWith("}")) {
      return "";
    }
    return String(details).trim();
  }
}

function getStatusConfig(isVi) {
  return {
    delinquent: {
      label: isVi ? "Nợ quá hạn (Khóa kho)" : "Delinquent (Access Locked)",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      dotClass: "bg-rose-500",
    },
    grace: {
      label: isVi ? "Trong thời gian ân hạn" : "Grace Period",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      dotClass: "bg-amber-500",
    },
    cured: {
      label: isVi ? "Đã tất toán / Khắc phục" : "Cured / Resolved",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      dotClass: "bg-emerald-500",
    },
    waived: {
      label: isVi ? "Đã miễn giảm nợ" : "Waived",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
      dotClass: "bg-slate-500",
    },
    termination_started: {
      label: isVi ? "Đang thanh lý hợp đồng" : "Termination Started",
      badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
      dotClass: "bg-purple-500",
    },
  };
}

function getActionTypeOptions(isVi) {
  return [
    { value: "credential_suspended", label: isVi ? "Tạm khóa mã PIN & quyền ra vào kho" : "Suspend PIN & Unit Access" },
    { value: "reminder_sent", label: isVi ? "Gửi thông báo nhắc nợ thanh toán" : "Send Payment Reminder" },
    { value: "customer_contacted", label: isVi ? "Đã gọi điện / trao đổi với khách" : "Customer Contacted" },
    { value: "payment_plan", label: isVi ? "Thống nhất lịch hẹn thanh toán / gia hạn" : "Agreed Payment Plan / Extension" },
    { value: "late_fee_added", label: isVi ? "Áp dụng phí phạt chậm thanh toán" : "Apply Late Payment Fee" },
    { value: "waived", label: isVi ? "Miễn giảm công nợ cho khách" : "Waive Customer Debt" },
    { value: "termination_started", label: isVi ? "Bắt đầu thủ tục đơn phương thanh lý HĐ" : "Start Contract Termination" },
    { value: "note", label: isVi ? "Ghi chú theo dõi nội bộ" : "Internal Follow-up Note" },
  ];
}

function getCaseStatusOptions(isVi) {
  return [
    { value: "", label: isVi ? "-- Giữ nguyên trạng thái hiện tại --" : "-- Keep Current Status --" },
    { value: "delinquent", label: isVi ? "Nợ quá hạn / Tạm khóa kho" : "Delinquent / Access Locked" },
    { value: "grace", label: isVi ? "Trong thời gian ân hạn" : "Grace Period" },
    { value: "cured", label: isVi ? "Đã tất toán nợ / Khôi phục quyền" : "Cured / Access Restored" },
    { value: "waived", label: isVi ? "Đã miễn giảm công nợ" : "Debt Waived" },
    { value: "termination_started", label: isVi ? "Bắt đầu thanh lý hợp đồng" : "Termination Started" },
  ];
}

function ManagerDelinquentCases() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const statusConfig = getStatusConfig(isVi);
  const actionTypeOptions = getActionTypeOptions(isVi);
  const caseStatusOptions = getCaseStatusOptions(isVi);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [copiedAgreement, setCopiedAgreement] = useState("");
  const [liquidatingItem, setLiquidatingItem] = useState(null);
  const [liquidateReason, setLiquidateReason] = useState("");
  const [auctionProceeds, setAuctionProceeds] = useState("");
  const [deductDeposit, setDeductDeposit] = useState(true);
  const [liquidating, setLiquidating] = useState(false);

  async function load() {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await managerService.getDelinquentCases(facilityId);
      setCases(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hồ sơ nợ quá hạn.", "Unable to load delinquent cases."));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!facilityLoading && !facilityId) {
      setLoading(false);
    } else if (facilityId) {
      load();
    }
  }, [facilityId, facilityLoading]);

  function updateDraft(id, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  }

  async function submitAction(id) {
    const draft = drafts[id] || {};
    if (!draft.actionType) {
      setError(tr("Vui lòng chọn Hành động xử lý trước khi lưu.", "Please select an action type before saving."));
      return;
    }
    setSubmittingId(id);
    setError("");
    setNotice("");
    try {
      await managerService.createDelinquentCaseAction(id, {
        actionType: draft.actionType,
        note: draft.note || undefined,
        lateFeeAmount: draft.lateFeeAmount ? Number(draft.lateFeeAmount) : undefined,
        updateCaseStatus: draft.updateCaseStatus || undefined,
      });
      setNotice(
        tr(
          "Đã ghi nhận biện pháp xử lý và cập nhật trạng thái hồ sơ thành công.",
          "Action recorded and case status updated successfully."
        )
      );
      setDrafts((prev) => ({ ...prev, [id]: {} }));
      await load();
    } catch (err) {
      setError(err?.message || tr("Không thể ghi nhận biện pháp xử lý. Vui lòng thử lại.", "Unable to save action. Please try again."));
    } finally {
      setSubmittingId(null);
    }
  }

  async function submitLiquidation(e) {
    e.preventDefault();
    if (!liquidatingItem || !liquidateReason.trim()) return;
    setLiquidating(true);
    setError("");
    setNotice("");
    try {
      const res = await managerService.liquidateAgreement(liquidatingItem.agreementId, {
        reason: liquidateReason.trim(),
        auctionProceedsAmount: auctionProceeds !== "" ? Number(auctionProceeds) : undefined,
        deductDeposit,
      });
      setNotice(
        tr(
          `Đã thanh lý hợp đồng #${res?.agreementNo || liquidatingItem.agreementNo} (Khấu trừ cọc: ${formatVnd(res?.deductedDepositAmount || 0)}).`,
          `Liquidated agreement #${res?.agreementNo || liquidatingItem.agreementNo} (Deposit deducted: ${formatVnd(res?.deductedDepositAmount || 0)}).`
        )
      );
      setLiquidatingItem(null);
      setLiquidateReason("");
      setAuctionProceeds("");
      setDeductDeposit(true);
      await load();
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Không thể thanh lý hợp đồng. Vui lòng kiểm tra trạng thái quá hạn.",
            "Unable to liquidate agreement. Please verify overdue status."
          )
      );
    } finally {
      setLiquidating(false);
    }
  }

  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedAgreement(text);
    setTimeout(() => setCopiedAgreement(""), 2000);
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const totalCount = cases.length;
    const totalDebt = cases
      .filter((c) => c.status !== "cured" && c.status !== "waived")
      .reduce((acc, c) => acc + (Number(c.currentDebt) || 0), 0);
    const delinquentCount = cases.filter((c) => c.status === "delinquent").length;
    const graceCount = cases.filter((c) => c.status === "grace").length;
    const curedCount = cases.filter((c) => c.status === "cured").length;
    return { totalCount, totalDebt, delinquentCount, graceCount, curedCount };
  }, [cases]);

  // Filtered List
  const filteredCases = useMemo(() => {
    return cases.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const nameMatch = (item.customerName || "").toLowerCase().includes(query);
        const agrMatch = (item.agreementNo || "").toLowerCase().includes(query);
        const unitMatch = (item.unitCode || "").toLowerCase().includes(query);
        const phoneMatch = (item.customerPhone || "").toLowerCase().includes(query);
        return nameMatch || agrMatch || unitMatch || phoneMatch;
      }
      return true;
    });
  }, [cases, statusFilter, searchTerm]);

  return (
    <div className="space-y-5">
      {/* Page Title & Overview */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {t("manager.delinquent", tr("Xử lý nợ quá hạn & Khóa kho", "Delinquent Cases & Lockout"))}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {tr(
              "Quản lý thu hồi công nợ, ghi nhận biên bản liên hệ, tạm khóa mã PIN mở kho hoặc đơn phương thanh lý hợp đồng.",
              "Manage overdue debt collection, log customer outreach, suspend unit access PINs, or execute contract liquidation."
            )}
          </p>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">{tr("Tổng hồ sơ nợ", "Total Cases")}</span>
            <span className="material-symbols-outlined text-[20px] text-blue-500">rule_folder</span>
          </div>
          <div className="mt-1.5 text-2xl font-black tracking-tight text-slate-900">
            {stats.totalCount}
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-rose-600">
            <span className="text-xs font-semibold">{tr("Tổng nợ tồn đọng", "Outstanding Debt")}</span>
            <span className="material-symbols-outlined text-[20px] text-rose-500">payments</span>
          </div>
          <div className="mt-1.5 text-2xl font-black tracking-tight text-rose-700">
            {formatVnd(stats.totalDebt)}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-semibold">{tr("Đang ân hạn", "In Grace Period")}</span>
            <span className="material-symbols-outlined text-[20px] text-amber-500">hourglass_top</span>
          </div>
          <div className="mt-1.5 text-2xl font-black tracking-tight text-amber-800">
            {stats.graceCount}
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">{tr("Nợ xấu / Khóa kho", "Delinquent / Locked")}</span>
            <span className="material-symbols-outlined text-[20px] text-rose-600">lock</span>
          </div>
          <div className="mt-1.5 text-2xl font-black tracking-tight text-rose-600">
            {stats.delinquentCount}
          </div>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-emerald-600 hover:text-emerald-800"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-rose-600">error</span>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            className="text-rose-600 hover:text-rose-800"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        {/* Search Input */}
        <div className="relative min-w-[240px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-slate-400">
            search
          </span>
          <input
            type="text"
            placeholder={tr("Tìm theo tên khách, mã hợp đồng (#AGR...), mã kho...", "Search by customer name, agreement #, unit code...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-1.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${
              statusFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tr("Tất cả", "All")} ({cases.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("delinquent")}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${
              statusFilter === "delinquent"
                ? "bg-rose-600 text-white"
                : "bg-rose-50 text-rose-700 hover:bg-rose-100"
            }`}
          >
            {tr("Khóa kho", "Locked")} ({stats.delinquentCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("grace")}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${
              statusFilter === "grace"
                ? "bg-amber-600 text-white"
                : "bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            {tr("Đang ân hạn", "Grace Period")} ({stats.graceCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("cured")}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${
              statusFilter === "cured"
                ? "bg-emerald-600 text-white"
                : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {tr("Đã giải quyết", "Cured")} ({stats.curedCount})
          </button>
        </div>
      </div>

      {/* Cases List */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <TableSkeleton rows={4} columns={5} />
        ) : filteredCases.length === 0 ? (
          <EmptyState
            icon="rule_folder"
            title={tr("Không tìm thấy hồ sơ nợ quá hạn nào", "No delinquent cases found")}
            description={tr(
              "Tất cả khách hàng phù hợp với bộ lọc hiện đang thanh toán đúng hạn hoặc không có công nợ tồn đọng.",
              "All matching customers are current on payments with no overdue balances."
            )}
          />
        ) : (
          filteredCases.map((item) => {
            const draft = drafts[item.id] || {};
            const expanded = expandedId === item.id;
            const statusMeta = statusConfig[item.status] || {
              label: item.status,
              badgeClass: "bg-slate-50 text-slate-700 border-slate-200",
              dotClass: "bg-slate-400",
            };

            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:border-slate-300 sm:p-6"
              >
                {/* Header row: Customer name, Unit, Agreement & Status */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 font-bold text-sm">
                      {item.customerName ? item.customerName.charAt(0).toUpperCase() : "U"}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-900">{item.customerName}</span>
                        {item.customerPhone && (
                          <a
                            href={`tel:${item.customerPhone}`}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-200 transition"
                          >
                            <span className="material-symbols-outlined text-[13px] text-slate-500">call</span>
                            {item.customerPhone}
                          </a>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {/* Unit Badge */}
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700">
                          <span className="material-symbols-outlined text-[14px]">warehouse</span>
                          {tr("Kho", "Unit")} {item.unitCode || "—"}
                        </span>

                        <span>•</span>

                        {/* Agreement No */}
                        <span className="font-mono text-slate-700 font-semibold">
                          #{item.agreementNo}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleCopy(item.agreementNo)}
                          className="text-slate-400 hover:text-slate-600 transition"
                          title={tr("Sao chép mã hợp đồng", "Copy agreement number")}
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            {copiedAgreement === item.agreementNo ? "check" : "content_copy"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <span
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
                    <span>{statusMeta.label}</span>
                  </span>
                </div>

                {/* Metrics 3-Col Box */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {/* Metric 1: Overdue Days */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-slate-400">schedule</span>
                      {tr("Thời gian quá hạn:", "Overdue Duration:")}
                    </span>
                    <div className="mt-1">
                      {item.overdueDays > 0 ? (
                        <span className="text-sm font-bold text-rose-600">
                          {tr(`Quá hạn ${item.overdueDays} ngày`, `${item.overdueDays} day(s) overdue`)}
                        </span>
                      ) : (
                        <span className="text-sm font-semibold text-slate-700">
                          {tr("0 ngày (Trong hạn ân hạn)", "0 days (Within grace period)")}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Metric 2: Current Debt */}
                  <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-3">
                    <span className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-rose-500">payments</span>
                      {tr("Tổng công nợ tồn đọng:", "Total Outstanding Debt:")}
                    </span>
                    <div className="mt-1 text-base font-extrabold text-rose-700">
                      {formatVnd(item.currentDebt || item.outstandingSnapshot)}
                    </div>
                  </div>

                  {/* Metric 3: Grace Period Ends */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-slate-400">event_available</span>
                      {tr("Hạn chót ân hạn:", "Grace Period Ends:")}
                    </span>
                    <div className="mt-1 text-xs font-bold text-slate-800">
                      {formatDateTime(item.graceEndsAt, isVi)}
                    </div>
                  </div>
                </div>

                {/* Collapsible Action History Toggle & Liquidation Button */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : item.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition"
                  >
                    <span>
                      {expanded
                        ? tr("Thu gọn nhật ký xử lý", "Collapse action log")
                        : tr(
                            `Xem lịch sử xử lý (${item.actions?.length ?? 0})`,
                            `View action history (${item.actions?.length ?? 0})`
                          )}
                    </span>
                    <span className={`material-symbols-outlined text-[16px] transition-transform ${expanded ? "rotate-180" : ""}`}>
                      expand_more
                    </span>
                  </button>

                  {item.status !== "cured" && item.status !== "waived" && (
                    <button
                      type="button"
                      onClick={() => {
                        setLiquidatingItem(item);
                        setLiquidateReason(
                          tr(
                            "Khách hàng quá hạn kéo dài không gia hạn, tiến hành niêm phong & thanh lý kho.",
                            "Extended overdue non-payment without renewal; proceeding with unit sealing & contract liquidation."
                          )
                        );
                        setAuctionProceeds("");
                        setDeductDeposit(true);
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
                    >
                      <span className="material-symbols-outlined text-[15px]">gavel</span>
                      <span>{tr("Thanh lý hợp đồng", "Liquidate Agreement")}</span>
                    </button>
                  )}
                </div>

                {/* Action History Timeline */}
                {expanded && (
                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                    {(item.actions ?? []).length === 0 ? (
                      <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-400">
                        {tr("Chưa có lịch sử xử lý nợ nào được ghi nhận cho hồ sơ này.", "No collection actions recorded for this case yet.")}
                      </p>
                    ) : (
                      item.actions.map((action) => {
                        const noteContent = parseActionDetails(action.details);
                        const actionMeta = actionTypeOptions.find((opt) => opt.value === action.actionType);

                        return (
                          <div
                            key={action.id}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {actionMeta ? actionMeta.label : action.actionType}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {tr("bởi", "by")} <strong className="text-slate-600">{action.performedByName || tr("Hệ thống", "System")}</strong> • {formatDateTime(action.occurredAt, isVi)}
                              </span>
                            </div>
                            {noteContent ? (
                              <div className="mt-2 text-xs text-slate-700 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200/70">
                                {noteContent}
                              </div>
                            ) : null}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* Form Ghi nhận hành động mới */}
                {item.status !== "cured" && item.status !== "waived" && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <div className="flex items-center gap-1.5 mb-3 text-xs font-bold uppercase tracking-wider text-slate-700">
                      {tr("Ghi nhận biện pháp xử lý & Cập nhật trạng thái kho", "Record Collection Action & Update Status")}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {/* Action Type */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {tr("Hành động xử lý", "Action Type")} <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <select
                            value={draft.actionType || ""}
                            onChange={(e) => updateDraft(item.id, "actionType", e.target.value)}
                            className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500 pr-8"
                          >
                            <option value="" disabled>{tr("-- Chọn biện pháp xử lý --", "-- Select action type --")}</option>
                            {actionTypeOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-slate-400">
                            expand_more
                          </span>
                        </div>
                      </div>

                      {/* Update Case Status */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {tr("Cập nhật trạng thái hồ sơ (tùy chọn)", "Update Case Status (optional)")}
                        </label>
                        <div className="relative">
                          <select
                            value={draft.updateCaseStatus || ""}
                            onChange={(e) => updateDraft(item.id, "updateCaseStatus", e.target.value)}
                            className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500 pr-8"
                          >
                            {caseStatusOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-slate-400">
                            expand_more
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Late Fee Amount when adding manual penalty */}
                    {draft.actionType === "late_fee_added" && (
                      <div className="mt-3">
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {tr("Số tiền phí phạt bổ sung (VNĐ)", "Additional Late Fee Amount (VND)")}
                        </label>
                        <input
                          type="number"
                          min="1000"
                          step="1000"
                          value={draft.lateFeeAmount || ""}
                          onChange={(e) => updateDraft(item.id, "lateFeeAmount", e.target.value)}
                          placeholder={tr("VD: 50000", "e.g. 50000")}
                          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                        />
                      </div>
                    )}

                    {/* Notes */}
                    <div className="mt-3">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {tr("Ghi chú chi tiết / Tóm tắt trao đổi", "Detailed Notes / Contact Summary")}
                      </label>
                      <textarea
                        rows={2}
                        placeholder={tr(
                          "Nhập nội dung cuộc gọi trao đổi với khách hàng, biên bản tạm khóa kho hoặc thỏa thuận hẹn ngày thanh toán...",
                          "Log customer call notes, lockout record, or promised payment date..."
                        )}
                        value={draft.note || ""}
                        onChange={(e) => updateDraft(item.id, "note", e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 shadow-2xs placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>

                    {/* Shortcuts & Submit Action */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500">{tr("Phím tắt nhanh:", "Quick Actions:")}</span>
                        <button
                          type="button"
                          onClick={() => {
                            updateDraft(item.id, "actionType", "credential_suspended");
                            updateDraft(item.id, "updateCaseStatus", "delinquent");
                            updateDraft(
                              item.id,
                              "note",
                              tr(
                                "Tạm khóa mã PIN và quyền ra vào kho do quá hạn thanh toán.",
                                "Temporarily suspended access PIN and unit entry due to overdue payment."
                              )
                            );
                          }}
                          className="whitespace-nowrap px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 transition shadow-2xs"
                        >
                          {tr("Khóa mã PIN", "Suspend PIN")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateDraft(item.id, "actionType", "reminder_sent");
                            updateDraft(
                              item.id,
                              "note",
                              tr(
                                "Đã gửi thông báo nhắc nợ thanh toán cước thuê kho.",
                                "Sent overdue storage payment reminder."
                              )
                            );
                          }}
                          className="whitespace-nowrap px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 transition shadow-2xs"
                        >
                          {tr("Gửi nhắc nợ", "Send Reminder")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateDraft(item.id, "actionType", "customer_contacted");
                            updateDraft(item.id, "updateCaseStatus", "cured");
                            updateDraft(
                              item.id,
                              "note",
                              tr(
                                "Khách hàng đã thanh toán đầy đủ công nợ tồn đọng.",
                                "Customer has paid all outstanding overdue balance in full."
                              )
                            );
                          }}
                          className="whitespace-nowrap px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition shadow-2xs"
                        >
                          {tr("Đã tất toán nợ", "Mark Cured")}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={submittingId === item.id}
                        onClick={() => submitAction(item.id)}
                        className="whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50 transition"
                      >
                        {submittingId === item.id ? tr("Đang lưu...", "Saving...") : tr("Lưu biện pháp xử lý", "Save Action")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {liquidatingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitLiquidation}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {tr("Thanh lý & Niêm phong HĐ", "Liquidate & Seal Agreement")} #{liquidatingItem.agreementNo}
              </h3>
              <button
                type="button"
                onClick={() => setLiquidatingItem(null)}
                className="whitespace-nowrap rounded-lg border px-2.5 py-1 text-slate-600 hover:bg-slate-50"
              >
                {tr("Đóng", "Close")}
              </button>
            </div>

            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-800">
              <p className="font-semibold">
                {tr("Kho", "Unit")} {liquidatingItem.unitCode} • {tr("Công nợ:", "Debt:")} {formatVnd(liquidatingItem.currentDebt || liquidatingItem.outstandingSnapshot)}
              </p>
              <p className="mt-1 text-[11px]">
                {tr(
                  "Thao tác này sẽ thu hồi vĩnh viễn mọi PIN/quyền truy cập, chấm dứt hợp đồng và chuyển kho sang chờ kiểm tra.",
                  "This will permanently revoke all access PINs, terminate the agreement, and move the unit to pending inspection."
                )}
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">{tr("Lý do thanh lý *", "Liquidation Reason *")}</label>
              <textarea
                required
                rows={3}
                value={liquidateReason}
                onChange={(e) => setLiquidateReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {tr("Số tiền thu hồi đấu giá / thanh lý (VNĐ, tùy chọn)", "Auction / Liquidation Proceeds (VND, optional)")}
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={auctionProceeds}
                onChange={(e) => setAuctionProceeds(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={deductDeposit}
                onChange={(e) => setDeductDeposit(e.target.checked)}
                className="rounded border-slate-300"
              />
              {tr("Khấu trừ toàn bộ tiền cọc còn lại để bù đắp công nợ", "Deduct remaining security deposit toward outstanding debt")}
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={liquidating}
                onClick={() => setLiquidatingItem(null)}
                className="whitespace-nowrap rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                {tr("Hủy", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={liquidating || !liquidateReason.trim()}
                className="whitespace-nowrap rounded-lg bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {liquidating ? tr("Đang xử lý...", "Processing...") : tr("Xác nhận thanh lý", "Confirm Liquidation")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default ManagerDelinquentCases;
