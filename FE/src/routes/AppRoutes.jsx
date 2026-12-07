import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation, Link } from "react-router-dom";
import PageTransition from "../components/PageTransition";
import CustomerLayouts from "../layouts/CustomerLayouts";
import StaffLayouts from "../layouts/StaffLayouts";
import AdminLayouts from "../layouts/AdminLayouts";
import RequireAuth from "../components/RequireAuth";
import {
  STAFF_ROLES,
  MANAGER_ROLES,
  OPERATIONS_ROLES,
  ADMIN_ROLES,
  CUSTOMER_ROLES,
  getDefaultRouteForUser,
} from "../constants/roles";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";

// Eagerly loaded critical guest routes for instant response
import CustomerHome from "../pages/CustomerHome";
import AuthScene from "../pages/AuthScene";

// Lazy-loaded customer routes (code-split on demand)
const AboutPage = lazy(() => import("../pages/AboutPage"));
const CustomerStorageDetail = lazy(() => import("../pages/CustomerStorageDetail"));
const CustomerBilling = lazy(() => import("../pages/CustomerBilling"));
const Profile = lazy(() => import("../pages/Profile"));
const CustomerPaymentCheckout = lazy(() => import("../pages/CustomerPaymentCheckout"));
const CustomerReservationDetail = lazy(() => import("../pages/CustomerReservationDetail"));
const CustomerAccessControl = lazy(() => import("../pages/CustomerAccessControl"));
const CustomerStoragePass = lazy(() => import("../pages/CustomerStoragePass"));
const CustomerSupport = lazy(() => import("../pages/CustomerSupport"));
const CustomerMyUnits = lazy(() => import("../pages/CustomerMyUnits"));

// Lazy-loaded staff portal
const StaffDashboard = lazy(() => import("../pages/StaffDashboard"));
const StaffInspectionsPage = lazy(() => import("../pages/StaffInspectionsPage"));

// Lazy-loaded facility manager portal
const ManagerUnits = lazy(() => import("../pages/ManagerUnits"));
const ManagerDashboard = lazy(() => import("../pages/ManagerDashboard"));
const ManagerTransferRequests = lazy(() => import("../pages/ManagerTransferRequests"));
const ManagerShifts = lazy(() => import("../pages/ManagerShifts"));
const ManagerChargeProposals = lazy(() => import("../pages/ManagerChargeProposals"));
const ManagerRefundApprovals = lazy(() => import("../pages/ManagerRefundApprovals"));
const ManagerAgreements = lazy(() => import("../pages/ManagerAgreements"));
const ManagerAgreementDetailPage = lazy(() => import("../pages/ManagerAgreementDetailPage"));
const ManagerDelinquentCases = lazy(() => import("../pages/ManagerDelinquentCases"));
const ManagerFacilityUsersPage = lazy(() => import("../pages/ManagerFacilityUsersPage"));
const ManagerTicketsPage = lazy(() => import("../pages/ManagerTicketsPage"));
const ManagerExpiringContractsPage = lazy(() => import("../pages/ManagerExpiringContractsPage"));
const ManagerPricing = lazy(() => import("../pages/ManagerPricing"));

// Lazy-loaded business operations & admin governance portals
const AdminDashboard = lazy(() => import("../pages/AdminDashboard"));
const AdminUsers = lazy(() => import("../pages/AdminUsers"));
const AdminUserDetail = lazy(() => import("../pages/AdminUserDetail"));
const AdminCrudPage = lazy(() => import("../pages/AdminCrudPage"));
const AdminAuditLog = lazy(() => import("../pages/AdminAuditLog"));

function RouteSuspenseFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <span className="material-symbols-outlined animate-spin text-[32px] text-[#1d5fe5]">
          progress_activity
        </span>
        <span className="text-[12px] font-semibold text-[#8996a9]">{t("common.loading", "Đang tải dữ liệu...")}</span>
      </div>
    </div>
  );
}

function OperationsModulePlaceholder({ title, description, endpoint }) {
  return (
    <div className="reference-dashboard max-w-4xl mx-auto">
      <section className="reference-card p-8 text-center">
        <span className="inline-block rounded-full bg-blue-50 px-3 py-1 font-mono text-[11px] font-bold text-blue-700 border border-blue-200 mb-3">
          SYS-OPS • WAVE 2 READY
        </span>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
          {description}
        </p>
        {endpoint && (
          <p className="mt-3 font-mono text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg inline-block px-3 py-1.5">
            API ready: {endpoint}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link to="/ops-overview" className="reference-button-primary">
            Back to Operations Overview
          </Link>
          <Link to="/ops-facilities" className="reference-button-secondary">
            Manage Facilities
          </Link>
        </div>
      </section>
    </div>
  );
}

// Nhân viên/Quản lý/Điều hành/Admin đã đăng nhập không xem giao diện khách hàng ở "/";
// tự động điều hướng về đúng dashboard theo role. Khách/Customer xem trang Giới thiệu tại "/".
function RoleAwareLanding() {
  const { user, loading } = useAuth();
  if (loading) return <RouteSuspenseFallback />;
  if (user) {
    const dest = getDefaultRouteForUser(user);
    if (dest && dest !== "/") {
      return <Navigate to={dest} replace />;
    }
  }
  return <AboutPage />;
}

// Central route table: public guest exploration (/ & /units) plus protected routes.
function AppRoutes() {
  const location = useLocation();

  return (
    <PageTransition>
      <Suspense fallback={<RouteSuspenseFallback />}>
        <Routes location={location} key={location.pathname}>
          <Route path="/login" element={<AuthScene />} />
          <Route path="/register" element={<AuthScene />} />

          {/* Public customer browsing */}
          <Route element={<CustomerLayouts />}>
            {/* Default root route renders AboutPage directly */}
            <Route path="/" element={<RoleAwareLanding />} />
            <Route path="/units" element={<CustomerHome />} />
            <Route path="/about" element={<Navigate to="/" replace />} />
            <Route path="/intro" element={<Navigate to="/" replace />} />
            <Route path="/home" element={<Navigate to="/units" replace />} />
            <Route path="/storage-detail" element={<CustomerStorageDetail />} />
            <Route path="/support" element={<CustomerSupport />} />

            {/* Protected routes: require login (all roles: Customer, Staff, Manager, Operations, Admin) */}
            <Route element={<RequireAuth />}>
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-units" element={<CustomerMyUnits />} />
              <Route path="/my-storages" element={<Navigate to="/my-units" replace />} />
              <Route path="/access-control" element={<CustomerAccessControl />} />
              <Route path="/access-ccontrol" element={<Navigate to="/access-control" replace />} />
              <Route path="/storage-pass" element={<CustomerStoragePass />} />
              <Route path="/storage-management" element={<CustomerStoragePass />} />
            </Route>
            <Route element={<RequireAuth allowedRoles={CUSTOMER_ROLES} />}>
              <Route path="/checkout" element={<CustomerPaymentCheckout />} />
              <Route path="/reservations/:id" element={<CustomerReservationDetail />} />
              <Route path="/payment" element={<CustomerPaymentCheckout />} />
              <Route path="/billing" element={<CustomerBilling />} />
            </Route>
          </Route>

          {/* Protected staff portal */}
          <Route element={<RequireAuth allowedRoles={[...STAFF_ROLES, ...MANAGER_ROLES]} />}>
            <Route element={<StaffLayouts />}>
              <Route path="/staff-dashboard" element={<StaffDashboard />} />
              <Route path="/staff-shifts" element={<StaffDashboard initialTab="shifts" />} />
              <Route path="/staff-support-tickets" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-tickets" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-move-outs" element={<StaffInspectionsPage />} />
              <Route path="/staff-inspections" element={<StaffInspectionsPage />} />
              {/* Đóng/Vô hiệu hóa toàn bộ route dẫn tới trang tạo đơn tại quầy (Walk-in Booking) */}
              <Route path="/walk-in" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/walk-in-booking" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-walk-in" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-booking" element={<Navigate to="/staff-dashboard" replace />} />
            </Route>
          </Route>

          {/* Protected management portals: 3 strictly separated role groups sharing shell chrome */}
          <Route element={<AdminLayouts />}>
            {/* Facility Manager console: strictly restricted to Facility Managers */}
            <Route element={<RequireAuth allowedRoles={MANAGER_ROLES} />}>
              <Route path="/manager-dashboard" element={<ManagerDashboard />} />
              <Route path="/manager-units" element={<ManagerUnits />} />
              <Route path="/manager-transfer-requests" element={<ManagerTransferRequests />} />
              <Route path="/manager-shifts" element={<ManagerShifts />} />
              <Route path="/manager-tickets" element={<ManagerTicketsPage />} />
              <Route path="/manager-move-outs" element={<ManagerExpiringContractsPage />} />
              <Route path="/manager-expiring-contracts" element={<ManagerExpiringContractsPage />} />
              <Route path="/manager-pricing" element={<ManagerPricing />} />
              <Route path="/manager-charge-proposals" element={<ManagerChargeProposals />} />
              <Route path="/manager-refund-approvals" element={<ManagerRefundApprovals />} />
              <Route path="/manager-agreements" element={<ManagerAgreements />} />
              <Route path="/manager-agreements/:id" element={<ManagerAgreementDetailPage />} />
              <Route path="/manager-delinquent-cases" element={<ManagerDelinquentCases />} />
              <Route path="/manager-users" element={<ManagerFacilityUsersPage />} />
              <Route path="/manager-facility-users" element={<ManagerFacilityUsersPage />} />
            </Route>

            {/* Business Operations Manager console: strictly restricted to Operations */}
            <Route element={<RequireAuth allowedRoles={OPERATIONS_ROLES} />}>
              <Route path="/ops" element={<Navigate to="/ops-overview" replace />} />
              <Route path="/ops-overview" element={<AdminDashboard />} />
              <Route path="/ops-facilities" element={<AdminCrudPage key="facilities" resource="facilities" />} />
              <Route path="/ops-facilities/:id" element={<AdminCrudPage key="facility-detail" resource="facilities" />} />
              <Route path="/ops-pricing" element={<ManagerPricing />} />
              <Route
                path="/ops-policies"
                element={
                  <OperationsModulePlaceholder
                    title="Rental Policies & Dynamic Transfer Limits"
                    description="Publish general rental policy versions and configure dynamic transfer limits across all facilities. Full UI ships in Wave 2."
                    endpoint="/api/v1/operations/policies & /api/v1/operations/policies/transfer-limits"
                  />
                }
              />
              <Route
                path="/ops-promotions"
                element={
                  <OperationsModulePlaceholder
                    title="Promotions & Fee Waivers"
                    description="Create and manage system-wide discount vouchers and promotional campaigns. Full UI ships in Wave 2."
                    endpoint="/api/v1/operations/promotions"
                  />
                }
              />
              <Route
                path="/ops-reports"
                element={
                  <OperationsModulePlaceholder
                    title="System Reports & CSV Export"
                    description="Analyze system-wide revenue, occupancy, and agreement status breakdowns with UTF-8 BOM CSV export. Full UI ships in Wave 2."
                    endpoint="/api/v1/operations/reports/system & /export"
                  />
                }
              />
            </Route>

            {/* System Administrator governance portal: IAM, Roles, Data Scope & Audit ONLY */}
            <Route element={<RequireAuth allowedRoles={ADMIN_ROLES} />}>
              <Route path="/admin" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-overview" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-users" element={<AdminUsers />} />
              <Route path="/admin-users/:id" element={<AdminUserDetail />} />
              <Route path="/admin-audit-log" element={<AdminAuditLog />} />
            </Route>
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </PageTransition>
  );
}

export default AppRoutes;
