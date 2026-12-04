import { useLocation } from "react-router-dom";

export default function GlobalShaderBackground() {
  const { pathname } = useLocation();

  // Background shader ONLY renders on customer pages and auth (login / register)
  // Dashboard background in Staff, Manager, Admin is pure solid white (pure dark in dark mode)
  const isDashboardRoute =
    pathname.startsWith("/staff") ||
    pathname.startsWith("/manager") ||
    pathname.startsWith("/admin");

  if (isDashboardRoute || pathname === "/access-control" || pathname === "/billing") {
    return (
      <div
        aria-hidden="true"
        className="global-portal-background global-dashboard-background fixed inset-0 -z-10 pointer-events-none"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="global-portal-background global-customer-background fixed inset-0 -z-10 pointer-events-none overflow-hidden"
    />
  );
}
