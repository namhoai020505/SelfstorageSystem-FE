import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  Trash2,
  Building2,
  Calendar,
  AlertTriangle,
  Plus,
  Shield,
  Clock,
  Briefcase,
  Mail,
  Phone,
} from "lucide-react";
import adminUserService from "../api/adminUserService";
import AdminUserStatusForm from "../components/AdminUserStatusForm";
import AdminUserRolesForm from "../components/AdminUserRolesForm";
import AdminStaffAssignmentForm from "../components/AdminStaffAssignmentForm";
import adminStaffAssignmentService from "../api/adminStaffAssignmentService";

export default function AdminUserDetail() {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const formatDateTime = (value) => {
    if (!value) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? "—"
      : formatDate(parsed, { dateStyle: "short", timeStyle: "short" });
  };

  const getStatusLabel = (value) => {
    const map = {
      active: tr("Đang hoạt động", "Active"),
      disabled: tr("Đã vô hiệu hóa", "Disabled"),
      locked: tr("Đã khóa", "Locked"),
    };
    return map[String(value || "").toLowerCase()] || value || "—";
  };

  const getRoleLabel = (roleObj) => {
    const code = String(roleObj?.code || "").toLowerCase();
    const map = {
      system_administrator: tr("Quản trị hệ thống", "System Administrator"),
      business_operations_manager: tr("Quản lý vận hành", "Business Operations Manager"),
      facility_manager: tr("Quản lý cơ sở", "Facility Manager"),
      facility_staff: tr("Nhân viên cơ sở", "Facility Staff"),
      storage_customer: tr("Khách hàng", "Customer"),
      customer: tr("Khách hàng", "Customer"),
    };
    return map[code] || roleObj?.displayName || roleObj?.code || "—";
  };

  const getLoginResultLabel = (value) => {
    const map = {
      succeeded: tr("Thành công", "Succeeded"),
      failed: tr("Thất bại", "Failed"),
      locked: tr("Bị khóa", "Locked"),
      blocked: tr("Bị chặn", "Blocked"),
    };
    return map[String(value || "").toLowerCase()] || value || "—";
  };

  const { id } = useParams();
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "logins"
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingRoles, setSavingRoles] = useState(false);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [deletingAssignment, setDeletingAssignment] = useState(null);
  const [deleteMessage, setDeleteMessage] = useState(null);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const deletePending = useRef(false);
  const activeUser = useRef(id);

  useEffect(() => {
    activeUser.current = id;
    return () => {
      activeUser.current = null;
    };
  }, [id]);

  const assignmentBusy = savingAssignment || deletingAssignment !== null;
  const [roleNotice, setRoleNotice] = useState(null);
  const validId = /^[1-9]\d*$/.test(id || "");
  const loading = validId && (result?.id !== id || result?.attempt !== attempt);
  const error = !validId
    ? tr("Mã người dùng không hợp lệ.", "Invalid user ID.")
    : loading
    ? ""
    : result?.error;
  const user = !loading && !error ? result?.data : null;

  useEffect(() => {
    if (!validId) return;
    let active = true;
    adminUserService.getUser(id).then(
      (data) => {
        if (active) setResult({ id, attempt, data });
      },
      (err) => {
        if (active)
          setResult({
            id,
            attempt,
            error:
              err.status === 404
                ? tr("Không tìm thấy tài khoản người dùng.", "User account not found.")
                : err.message || tr("Không thể tải thông tin người dùng.", "Failed to load user information."),
          });
      }
    );
    return () => {
      active = false;
    };
  }, [id, attempt, validId]);

  const customer = user?.customerProfile;
  const employee = user?.employeeProfile;

  const userRoleCodes = (user?.roles || []).map((r) => (r.code || "").toLowerCase());

  // Determine user category: only facility staff and manager can have facility branch assignments
  const isFacilityStaffOrManager = userRoleCodes.some((code) =>
    code === "facility_staff" || code === "facility_manager" || code === "staff" || code === "manager"
  );

  async function removeAssignment(assignment) {
    if (deletePending.current || savingStatus || savingRoles || savingAssignment) return;
    const branchLabel = assignment.facilityName || assignment.facilityCode || assignment.facilityId;
    if (
      !window.confirm(
        tr(
          `Thu hồi phân công cơ sở ${branchLabel}?`,
          `Remove facility assignment for ${branchLabel}?`
        )
      )
    )
      return;
    deletePending.current = true;
    setDeletingAssignment(assignment.id);
    setDeleteMessage(null);
    try {
      await adminStaffAssignmentService.remove(assignment.id);
    } catch (err) {
      if (activeUser.current === id)
        setDeleteMessage({
          id,
          error: true,
          text:
            err.status === 404
              ? tr("Phân công không còn tồn tại. Vui lòng làm mới trang.", "Assignment no longer exists. Please refresh.")
              : err.message || tr("Không thể thu hồi phân công.", "Failed to remove assignment."),
        });
      return;
    } finally {
      deletePending.current = false;
      if (activeUser.current === id) setDeletingAssignment(null);
    }
    window.dispatchEvent(new Event("admin-data-changed"));
    if (activeUser.current !== id) return;
    setResult((current) =>
      current?.id === id && current.data?.employeeProfile
        ? {
            ...current,
            data: {
              ...current.data,
              employeeProfile: {
                ...current.data.employeeProfile,
                facilityAssignments: (current.data.employeeProfile.facilityAssignments || []).filter(
                  (item) => item.id !== assignment.id
                ),
              },
            },
          }
        : current
    );
    setDeleteMessage({
      id,
      error: false,
      text: tr("Đã thu hồi phân công cơ sở thành công.", "Facility assignment removed successfully."),
    });
    setTimeout(() => setDeleteMessage(null), 3500);
  }

  const loginCount = user?.recentLoginHistories?.length || 0;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto">
      {/* Top Toolbar */}
      <div className="reference-toolbar mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/admin-users"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 mb-1.5 transition"
          >
            <ArrowLeft size={14} /> {tr("Quay lại danh bạ người dùng", "Back to User Directory")}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1>{tr("Chi tiết tài khoản", "Account Details")}</h1>
            {user && (
              <span
                className={`reference-status whitespace-nowrap ${
                  user.status === "active" ? "active" : user.status === "locked" ? "maintenance" : "inactive"
                }`}
              >
                {getStatusLabel(user.status)}
              </span>
            )}
          </div>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || !validId || savingStatus || savingRoles || assignmentBusy}
            onClick={() => {
              setDeleteMessage(null);
              setAttempt((v) => v + 1);
            }}
            className="reference-button-secondary whitespace-nowrap"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            {tr("Làm mới", "Refresh")}
          </button>
        </div>
      </div>

      {/* Tabs Bar */}
      {user && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-zinc-800 mb-5">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === "overview"
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
            }`}
          >
            <Shield size={14} />
            <span>{tr("Vai trò & Phân quyền", "Roles & Permissions")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("logins")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === "logins"
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
            }`}
          >
            <Calendar size={14} />
            <span>{tr("Nhật ký đăng nhập", "Login Activity")}</span>
            <span className="rounded-full bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-zinc-300">
              {loginCount}
            </span>
          </button>
        </div>
      )}

      {roleNotice === id && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <span>
            {tr(
              "Cập nhật vai trò thành công. Người dùng cần đăng nhập lại để áp dụng quyền mới.",
              "Role updated successfully. User must sign in again to receive new permissions."
            )}
          </span>
        </div>
      )}

      {loading && (
        <p className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
          {tr("Đang tải thông tin tài khoản...", "Loading user details...")}
        </p>
      )}

      {error && (
        <div role="alert" className="reference-error mb-5">
          <AlertTriangle size={20} />
          <div>
            <strong>{tr("Lỗi tải thông tin", "Error Loading Details")}</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {user && activeTab === "overview" && (
        <>
          {/* Consolidated Header Profile Card */}
          <section className="reference-card mb-5 p-5">
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Column: Account Details Grid */}
              <div className="lg:col-span-7 xl:col-span-8 border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-zinc-800 pb-5 lg:pb-0 lg:pr-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold text-base border border-blue-100 dark:border-blue-900/60">
                    {(isFacilityStaffOrManager
                      ? employee?.fullName || customer?.fullName || user.email
                      : customer?.fullName || employee?.fullName || user.email
                    )
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 leading-tight truncate">
                      {isFacilityStaffOrManager
                        ? employee?.fullName || customer?.fullName || tr("Hồ sơ tài khoản", "Account Profile")
                        : customer?.fullName || employee?.fullName || tr("Hồ sơ tài khoản", "Account Profile")}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
                      {tr(
                        `Mã người dùng: #${user.id} · Tạo lúc ${formatDateTime(user.createdAt)}`,
                        `User ID: #${user.id} · Created ${formatDateTime(user.createdAt)}`
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 mb-0.5 flex items-center gap-1">
                      <Mail size={12} /> {tr("Địa chỉ Email", "Email Address")}
                    </span>
                    <strong className="text-slate-800 dark:text-zinc-100 font-semibold break-all">{user.email}</strong>
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 mb-0.5 flex items-center gap-1">
                      <Phone size={12} /> {tr("Số điện thoại", "Phone Number")}
                    </span>
                    <strong className="text-slate-800 dark:text-zinc-100 font-semibold">{user.phoneNumber || "—"}</strong>
                  </div>

                  {employee && (
                    <>
                      <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 mb-0.5 flex items-center gap-1">
                          <Briefcase size={12} /> {tr("Mã nhân viên", "Employee Code")}
                        </span>
                        <strong className="text-slate-800 dark:text-zinc-100 font-semibold font-mono">{employee.employeeCode}</strong>
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 mb-0.5 flex items-center gap-1">
                          <Calendar size={12} /> {tr("Ngày vào làm", "Hire Date")}
                        </span>
                        <strong className="text-slate-800 dark:text-zinc-100 font-semibold">{formatDateTime(employee.hireDate)}</strong>
                      </div>
                    </>
                  )}

                  {!employee && (
                    <>
                      <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 block mb-0.5">
                          {tr("CCCD / Hộ chiếu", "National ID / Passport")}
                        </span>
                        <strong className="text-slate-800 dark:text-zinc-100 font-semibold font-mono">{customer?.identityNumber || "—"}</strong>
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 block mb-0.5">
                          {tr("Địa chỉ thường trú", "Residential Address")}
                        </span>
                        <strong className="text-slate-800 dark:text-zinc-100 font-semibold truncate block">{customer?.address || "—"}</strong>
                      </div>

                      {customer?.emergencyContactName && (
                        <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800 sm:col-span-2">
                          <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 block mb-0.5">
                            {tr("Liên hệ khẩn cấp", "Emergency Contact")}
                          </span>
                          <strong className="text-slate-800 dark:text-zinc-100 font-semibold">
                            {customer.emergencyContactName} ({customer.emergencyContactPhone || "—"})
                          </strong>
                        </div>
                      )}
                    </>
                  )}

                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 mb-0.5 flex items-center gap-1">
                      <Clock size={12} /> {tr("Đăng nhập gần nhất", "Last Login")}
                    </span>
                    <strong className="text-slate-800 dark:text-zinc-100 font-semibold">{formatDateTime(user.lastLoginAt)}</strong>
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/60 p-2.5 border border-slate-100 dark:border-zinc-800">
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-400 block mb-0.5">
                      {tr("Vai trò hiện tại", "Roles Assigned")}
                    </span>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {(user.roles || []).map((r) => (
                        <span key={r.roleId || r.code} className="reference-pill !py-0 !px-1.5 !text-[10px] whitespace-nowrap">
                          {getRoleLabel(r)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Integrated Account Access & Status Form */}
              <div className="lg:col-span-5 xl:col-span-4">
                <AdminUserStatusForm
                  key={`status-${user.id}`}
                  user={user}
                  compact={true}
                  disabled={savingRoles || assignmentBusy}
                  onSavingChange={setSavingStatus}
                  onUpdated={(updated) => {
                    setResult((current) =>
                      current?.id === id && String(updated.id) === String(user.id)
                        ? {
                            ...current,
                            data: {
                              ...current.data,
                              status: updated.status,
                              updatedAt: updated.updatedAt ?? current.data.updatedAt,
                            },
                          }
                        : current
                    );
                  }}
                />
              </div>
            </div>
          </section>

          {/* Manage Roles Form */}
          <AdminUserRolesForm
            key={`roles-${user.id}`}
            user={user}
            disabled={savingStatus || assignmentBusy}
            onSavingChange={setSavingRoles}
            onUpdated={() => {
              setRoleNotice(id);
              setAttempt((v) => v + 1);
            }}
          />

          {/* Employee Facility Assignments (Rendered ONLY when user is an active Facility Staff or Manager) */}
          {isFacilityStaffOrManager && employee && (
            <section className="reference-card reference-table-card mb-5">
              <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                    <Building2 size={16} />
                  </span>
                  <div>
                    <h2>{tr("Phân công cơ sở chi nhánh", "Facility Branch Assignments")}</h2>
                    <p className="reference-muted text-[11px]">
                      {tr(
                        "Các cơ sở và vai trò vận hành được phân công cho nhân sự này.",
                        "Branches and operational roles assigned to this staff member."
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAssignForm((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition cursor-pointer whitespace-nowrap"
                >
                  <Plus size={13} />
                  <span>{showAssignForm ? tr("Ẩn biểu mẫu", "Hide Form") : tr("Phân công cơ sở", "Assign Branch")}</span>
                </button>
              </div>

              {/* Inline Branch Assignment Form */}
              {showAssignForm && (
                <div className="px-5 pt-3">
                  <AdminStaffAssignmentForm
                    key={`assignment-${user.id}`}
                    employee={employee}
                    userRoles={user?.roles}
                    user={user}
                    disabled={savingStatus || savingRoles || deletingAssignment !== null}
                    onSavingChange={setSavingAssignment}
                    onClose={() => setShowAssignForm(false)}
                    onCreated={(assignment) => {
                      setShowAssignForm(false);
                      setResult((current) =>
                        current?.id === id && current.data?.employeeProfile
                          ? {
                              ...current,
                              data: {
                                ...current.data,
                                employeeProfile: {
                                  ...current.data.employeeProfile,
                                  facilityAssignments: [
                                    ...(current.data.employeeProfile.facilityAssignments || []).filter(
                                      (item) => item.id !== assignment.id
                                    ),
                                    assignment,
                                  ],
                                },
                              },
                            }
                          : current
                      );
                    }}
                  />
                </div>
              )}

              {deleteMessage?.id === id && (
                <div
                  role={deleteMessage.error ? "alert" : "status"}
                  className={`mx-5 my-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                    deleteMessage.error
                      ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60"
                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                  }`}
                >
                  <span>{deleteMessage.text}</span>
                </div>
              )}

              {(!employee.facilityAssignments || employee.facilityAssignments.length === 0) ? (
                <p className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500">
                  {tr(
                    "Nhân sự này chưa có phân công cơ sở nào.",
                    "No facility branch assignments recorded for this employee."
                  )}
                </p>
              ) : (
                <div className="reference-table-scroll overflow-x-auto">
                  <table className="reference-table">
                    <thead>
                      <tr>
                        <th scope="col" className="whitespace-nowrap">{tr("Tên cơ sở", "Facility Name")}</th>
                        <th scope="col" className="whitespace-nowrap">{tr("Mã cơ sở", "Code")}</th>
                        <th scope="col" className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                        <th scope="col" className="text-right pr-5 whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employee.facilityAssignments.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <strong className="font-semibold text-slate-900 dark:text-zinc-100">
                              {r.facilityName || r.facilityCode}
                            </strong>
                          </td>
                          <td className="whitespace-nowrap">
                            <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                              {r.facilityCode || `#${r.facilityId}`}
                            </span>
                          </td>
                          <td className="whitespace-nowrap">
                            <span className={`reference-status whitespace-nowrap ${r.isActive ? "active" : "inactive"}`}>
                              {r.isActive ? tr("Đang phụ trách", "Active Duty") : tr("Đã kết thúc", "Ended")}
                            </span>
                          </td>
                          <td className="text-right pr-5 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={savingStatus || savingRoles || assignmentBusy}
                              onClick={() => removeAssignment(r)}
                              className="reference-button-danger !py-1 !px-2.5 !text-[11px] whitespace-nowrap"
                            >
                              <Trash2 size={12} />{" "}
                              {deletingAssignment === r.id ? tr("Đang gỡ...", "Removing...") : tr("Gỡ bỏ", "Remove")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Tab 2: Login Activity */}
      {user && activeTab === "logins" && (
        <section className="reference-card reference-table-card">
          <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-blue-600 dark:text-blue-400" />
              <h2>{tr("Lịch sử đăng nhập gần đây", "Recent Login History")}</h2>
            </div>
            <span className="reference-pill whitespace-nowrap">
              {tr(`${loginCount} bản ghi`, `${loginCount} records`)}
            </span>
          </div>

          {!user.recentLoginHistories?.length ? (
            <p className="py-12 text-center text-xs text-slate-400 dark:text-zinc-500">
              {tr(
                "Chưa ghi nhận lịch sử đăng nhập gần đây cho người dùng này.",
                "No recent login history recorded for this user."
              )}
            </p>
          ) : (
            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th scope="col" className="whitespace-nowrap">{tr("Thời gian", "Timestamp")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Email đăng nhập", "Attempted Email")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Kết quả", "Result")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Địa chỉ IP", "IP Address")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Cờ bảo mật", "Security Flag")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Lý do cảnh báo", "Flag Reason")}</th>
                  </tr>
                </thead>
                <tbody>
                  {user.recentLoginHistories.map((r) => (
                    <tr key={r.id}>
                      <td className="text-xs text-slate-600 dark:text-zinc-400 whitespace-nowrap">
                        {formatDateTime(r.occurredAt)}
                      </td>
                      <td>
                        <span className="font-mono text-xs">{r.attemptedEmail}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className={`reference-status whitespace-nowrap ${
                            r.result === "succeeded" ? "active" : "maintenance"
                          }`}
                        >
                          {getLoginResultLabel(r.result)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                          {r.ipAddress === "::1" || r.ipAddress === "127.0.0.1"
                            ? tr("Nội bộ", "Localhost")
                            : r.ipAddress || "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className={`reference-badge whitespace-nowrap ${
                            r.isSuspicious ? "red" : "gray"
                          }`}
                        >
                          {r.isSuspicious ? tr("Đáng ngờ", "Suspicious") : tr("Bình thường", "Normal")}
                        </span>
                      </td>
                      <td className="text-xs text-slate-500 dark:text-zinc-400">{r.suspiciousReason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
