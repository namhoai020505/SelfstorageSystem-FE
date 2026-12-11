import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import adminUserService from "../api/adminUserService";
import { ROLE_OPTIONS as roleOptions, USER_ROLES } from "../constants/roles";

export default function AdminUserRolesForm({
  user, disabled, onSavingChange, onUpdated }) {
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

  const getRoleLabel = (code, fallback) => {
    const map = {
      [USER_ROLES.SYSTEM_ADMINISTRATOR]: tr("Quản trị hệ thống", "System Administrator"),
      [USER_ROLES.BUSINESS_OPERATIONS_MANAGER]: tr("Quản lý vận hành", "Business Operations Manager"),
      [USER_ROLES.FACILITY_MANAGER]: tr("Quản lý cơ sở", "Facility Manager"),
      [USER_ROLES.FACILITY_STAFF]: tr("Nhân viên cơ sở", "Facility Staff"),
      [USER_ROLES.CUSTOMER]: tr("Khách hàng", "Customer"),
      [USER_ROLES.LEGACY_CUSTOMER]: tr("Khách hàng", "Customer"),
    };
    return map[String(code || "").toLowerCase()] || fallback || code;
  };

  const original = (user.roles || []).map((role) => role.code);
  const [selectedRole, setSelectedRole] = useState(original[0] || "storage_customer");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);
  const changed = selectedRole !== original[0] || original.length !== 1;
  const options = [
    ...roleOptions,
    ...original
      .filter((code) => !roleOptions.some(([value]) => value === code))
      .map((code) => [code, code]),
  ];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (disabled || submitting.current || !changed || !selectedRole) return;
    submitting.current = true;
    setSaving(true);
    onSavingChange(true);
    setError("");
    try {
      await adminUserService.updateRoles(user.id, [selectedRole]);
    } catch (err) {
      if (mounted.current)
        setError(
          err.status === 404
            ? tr("Không tìm thấy người dùng.", "User not found.")
            : err.message || tr("Không thể cập nhật vai trò.", "Failed to update roles.")
        );
      return;
    } finally {
      submitting.current = false;
      if (mounted.current) {
        setSaving(false);
        onSavingChange(false);
      }
    }
    window.dispatchEvent(new Event("admin-data-changed"));
    if (mounted.current) onUpdated();
  }

  return (
    <section className="reference-card mb-5 p-5">
      <div className="reference-card-heading mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2>{tr("Quản lý vai trò & phân quyền hệ thống", "Manage System Roles & Permissions")}</h2>
          <p className="reference-muted">
            {tr(
              "Chọn một vai trò phân quyền duy nhất cho tài khoản này.",
              "Select a single system role for this account."
            )}
          </p>
        </div>
      </div>

      {original.length > 1 && (
        <div className="mb-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
          <AlertTriangle size={16} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {isVi ? (
              <>
                Tài khoản này hiện đang có <strong>nhiều vai trò</strong> ({original.join(", ")}). Vui lòng chọn{" "}
                <strong>1 vai trò duy nhất</strong> bên dưới và bấm <strong>Lưu thay đổi vai trò</strong> để chuẩn hóa.
              </>
            ) : (
              <>
                This account currently has <strong>multiple roles</strong> ({original.join(", ")}). Please select a{" "}
                <strong>single role</strong> below and click <strong>Save Role Changes</strong> to standardize.
              </>
            )}
          </span>
        </div>
      )}

      {error && (
        <div role="alert" className="reference-error mb-4">
          <AlertTriangle size={18} />
          <div>
            <strong>{tr("Lỗi cập nhật vai trò", "Role Update Error")}</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} aria-busy={saving}>
        <fieldset disabled={saving || disabled} className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
          <legend className="sr-only">{tr("Vai trò người dùng", "User Roles")}</legend>
          {options.map(([code, label]) => {
            const isSelected = selectedRole === code;
            const assignedRole = (user.roles || []).find((r) => r.code === code);
            return (
              <label
                key={code}
                className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer relative ${
                  isSelected
                    ? "bg-blue-50/70 dark:bg-blue-950/35 border-blue-600 dark:border-blue-500 shadow-sm ring-2 ring-blue-500/20"
                    : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 hover:border-slate-300 dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="radio"
                  name="userRole"
                  value={code}
                  checked={isSelected}
                  onChange={() => setSelectedRole(code)}
                  className="mt-0.5 h-4 w-4 border-slate-300 dark:border-zinc-600 text-blue-600 focus:ring-blue-500"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="block text-xs font-bold text-slate-900 dark:text-zinc-100">
                      {getRoleLabel(code, label)}
                    </span>
                    {isSelected && (
                      <span className="inline-block shrink-0 px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-200 whitespace-nowrap">
                        {tr("Đang chọn", "Selected")}
                      </span>
                    )}
                  </div>
                  <span className="block font-mono text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                    {code}
                  </span>
                  {assignedRole && (
                    <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 font-medium mt-1.5">
                      {tr(
                        `Đã cấp: ${formatDateTime(assignedRole.grantedAt)} bởi ${assignedRole.grantedByEmail || assignedRole.grantedBy || "quản trị viên"}`,
                        `Granted: ${formatDateTime(assignedRole.grantedAt)} by ${assignedRole.grantedByEmail || assignedRole.grantedBy || "administrator"}`
                      )}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </fieldset>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800 pt-3">
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            {changed
              ? tr("Có thay đổi vai trò chưa được lưu.", "Unsaved role modifications pending.")
              : tr("Chưa có thay đổi vai trò nào.", "No role changes pending.")}
          </span>
          <button
            type="submit"
            disabled={saving || disabled || !changed}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              changed
                ? "bg-blue-600 text-white shadow-sm hover:bg-blue-700 cursor-pointer"
                : "bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-not-allowed"
            }`}
          >
            <ShieldCheck size={14} />
            {saving ? tr("Đang lưu...", "Saving...") : tr("Lưu thay đổi vai trò", "Save Role Changes")}
          </button>
        </div>
      </form>
    </section>
  );
}
