import { createContext, useCallback, useContext, useEffect, useState } from "react";
import managerService from "../api/managerCoreService";
import adminFacilityService from "../api/adminFacilityService";
import operationsApi from "../services/api/operationsApi";
import { useAuth } from "./AuthContext";
import { ADMIN_ROLES, MANAGER_ROLES, OPERATIONS_ROLES, hasAnyRole } from "../constants/roles";
import STORAGE_KEYS from "../constants/storageKeys";
import PAGINATION from "../constants/pagination";

const ManagerFacilityContext = createContext(null);

function normalizeFacilityList(items = []) {
  if (!Array.isArray(items)) return [];
  return items.map((f) => ({
    id: f.id,
    code: f.code || f.facilityCode,
    name: f.name || f.facilityName,
    addressLine: f.addressLine,
    city: f.city,
    status: f.status,
  }));
}

/**
 * Context quản lý cơ sở kho (facility) & thông báo vận hành dùng chung cho Manager, Operations và Admin.
 * - Facility Manager: Lấy danh sách kho được phân công từ /api/manager/my-facilities & polling transfer requests.
 * - Business Operations Manager: Lấy toàn bộ cơ sở từ /api/v1/operations/facilities (KHÔNG polling transfer requests).
 * - System Administrator: Lấy danh sách cơ sở read-only từ /api/admin/facilities (KHÔNG polling transfer requests).
 */
export function ManagerFacilityProvider({ children }) {
  const { user } = useAuth();
  const [facilities, setFacilities] = useState([]);
  const [facilityId, setFacilityIdState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Notification state: pending transfer requests (Facility Manager only)
  const [pendingTransfers, setPendingTransfers] = useState([]);
  const [latestNewTransfer, setLatestNewTransfer] = useState(null);

  const roles = (user?.roles || []).map((r) => String(r || "").toLowerCase());
  const isAdmin = hasAnyRole(roles, ADMIN_ROLES);
  const isOperations = hasAnyRole(roles, OPERATIONS_ROLES);
  const isManager = hasAnyRole(roles, MANAGER_ROLES);

  const setFacilityId = useCallback((id) => {
    setFacilityIdState(id);
    if (id) localStorage.setItem(STORAGE_KEYS.MANAGER_ACTIVE_FACILITY_ID, String(id));
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadFacilities() {
      if (!user) {
        setFacilities([]);
        setFacilityIdState(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setFacilityIdState(null);
      try {
        let list = [];
        if (isManager) {
          list = await managerService.getMyFacilities();
        } else if (isOperations) {
          const opsRes = await operationsApi.getFacilities({ PageSize: PAGINATION.MAX_PAGE_SIZE });
          list = normalizeFacilityList(opsRes?.items || []);
        } else if (isAdmin) {
          const adminRes = await adminFacilityService.getFacilities({ PageSize: PAGINATION.MAX_PAGE_SIZE });
          list = normalizeFacilityList(adminRes?.items || []);
        }

        if (cancelled) return;
        const validList = Array.isArray(list) ? list : [];
        setFacilities(validList);

        if (validList.length === 0) {
          if (isManager) {
            setError("No active storage facilities available for your account. Please contact an Administrator.");
          }
          setFacilityIdState(null);
          return;
        }

        setFacilityIdState((current) => {
          const stored = Number(localStorage.getItem(STORAGE_KEYS.MANAGER_ACTIVE_FACILITY_ID));
          const preferred =
            current && validList.some((facility) => facility.id === current)
              ? current
              : Number.isFinite(stored) && stored > 0 && validList.some((facility) => facility.id === stored)
              ? stored
              : null;
          const nextId = preferred ?? validList[0]?.id ?? null;
          if (nextId) localStorage.setItem(STORAGE_KEYS.MANAGER_ACTIVE_FACILITY_ID, String(nextId));
          return nextId;
        });
      } catch (err) {
        if (!cancelled) setError(err?.message || "Failed to load facilities list.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFacilities();
    return () => {
      cancelled = true;
    };
  }, [user, isManager, isOperations, isAdmin]);

  // Polling transfer requests ONLY for Facility Manager (Admin & Business Operations Manager get 403 on /api/manager/transfer-requests)
  const refreshTransferRequests = useCallback(async () => {
    if (!isManager || !facilityId) {
      setPendingTransfers([]);
      return [];
    }
    try {
      const res = await managerService.getTransferRequests(facilityId);
      const list = Array.isArray(res) ? res : [];
      const pending = list.filter((r) => {
        const s = (r.status || "").toLowerCase();
        return s === "pending" || s === "pending_payment" || s === "paid";
      });

      setPendingTransfers((prev) => {
        const prevIds = new Set(prev.map((p) => p.id));
        const newlyAdded = pending.find((p) => !prevIds.has(p.id));
        if (newlyAdded && prev.length > 0) {
          setLatestNewTransfer(newlyAdded);
        }
        return pending;
      });
      return list;
    } catch {
      return [];
    }
  }, [isManager, facilityId]);

  useEffect(() => {
    if (!isManager || !facilityId) {
      setPendingTransfers([]);
      return undefined;
    }
    refreshTransferRequests();
    const interval = setInterval(refreshTransferRequests, 12000);
    return () => clearInterval(interval);
  }, [isManager, facilityId, refreshTransferRequests]);

  const activeFacility = facilities.find((facility) => facility.id === facilityId) || null;
  const pendingTransferCount = pendingTransfers.length;

  const value = {
    facilities,
    facilityId,
    setFacilityId,
    activeFacility,
    loading,
    error,
    pendingTransfers,
    pendingTransferCount,
    latestNewTransfer,
    clearLatestNewTransfer: () => setLatestNewTransfer(null),
    refreshTransferRequests,
  };

  return <ManagerFacilityContext.Provider value={value}>{children}</ManagerFacilityContext.Provider>;
}

export function useManagerFacility() {
  const context = useContext(ManagerFacilityContext);
  if (!context) {
    throw new Error("useManagerFacility must be used within a ManagerFacilityProvider");
  }
  return context;
}

export default ManagerFacilityContext;
