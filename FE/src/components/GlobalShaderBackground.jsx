import React from "react";
import { useLocation } from "react-router-dom";

export default function GlobalShaderBackground() {
  const { pathname } = useLocation();

  const isDashboardRoute =
    pathname.startsWith("/staff") ||
    pathname.startsWith("/manager") ||
    pathname.startsWith("/admin");

  const isOperationalCanvas =
    isDashboardRoute || pathname === "/access-control" || pathname === "/billing";

  // Solid neutral surface for operational dashboards, access control, and billing.
  if (isOperationalCanvas) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none bg-[#F4F4F5] dark:bg-[#09090B] transition-colors duration-200"
      />
    );
  }

  // Crisp Architectural Vault surface for customer discovery (/, /units) and auth routes:
  // ultra-fine geometric blueprint grid over #FAFAFA (light) / #09090B (dark)
  // with a subtle top-edge Command Cobalt ambient wash — zero WebGL dark-shader noise.
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden vault-architectural-grid transition-colors duration-200"
    >
      <div className="absolute inset-0 vault-hero-spotlight" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/70 to-transparent dark:from-[#09090B] dark:via-[#09090B]/70" />
    </div>
  );
}
