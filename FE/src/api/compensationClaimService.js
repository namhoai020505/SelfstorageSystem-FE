import apiClient from "./apiClient";
import mediaService from "./mediaService";
import { enc, unwrap, unwrapRequired } from "../services/api/apiResponse";

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
}

/**
 * Standalone API service for Group 3 — Compensation Claims.
 * Strictly separate from refunds (managerCoreService) and ticket charge proposals.
 * Shared across Customer, Staff, Facility Manager, Business Operations Manager, and Admin (read-only audit).
 */
export const compensationClaimService = {
  // --- Media upload helper reusing existing mediaService ---
  async uploadEvidenceFile(file) {
    const uploaded = await mediaService.upload(file);
    return {
      objectUrl: uploaded.url,
      fileName: uploaded.fileName || file.name,
      mimeType: uploaded.contentType || file.type || "application/octet-stream",
      fileSizeBytes: uploaded.size ?? file.size ?? null,
    };
  },

  // ==========================================
  // 1. Customer Endpoints
  // ==========================================
  async createClaim(payload) {
    const res = await apiClient.post("/customer/compensation-claims", payload);
    return unwrapRequired(res, "Không thể gửi yêu cầu bồi thường.");
  },

  async getMyClaims(params = {}) {
    const res = await apiClient.get("/customer/compensation-claims", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Không thể tải danh sách yêu cầu bồi thường.");
  },

  async getMyClaimDetail(id) {
    const res = await apiClient.get(`/customer/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async addCustomerEvidence(id, payload) {
    const res = await apiClient.post(
      `/customer/compensation-claims/${enc(id)}/evidences`,
      payload
    );
    return unwrapRequired(res, "Không thể đính kèm chứng cứ.");
  },

  async respondOffsetConsent(id, payload) {
    const res = await apiClient.post(
      `/customer/compensation-claims/${enc(id)}/offset-consent`,
      payload
    );
    return unwrapRequired(res, "Không thể ghi nhận phản hồi đồng thuận cấn trừ.");
  },

  async withdrawClaim(id, payload = {}) {
    const res = await apiClient.post(
      `/customer/compensation-claims/${enc(id)}/withdraw`,
      payload
    );
    return unwrapRequired(res, "Không thể rút yêu cầu bồi thường.");
  },

  // ==========================================
  // 2. Staff Endpoints (Facility-Scoped)
  // ==========================================
  async getStaffClaims(params = {}) {
    const res = await apiClient.get("/staff/compensation-claims", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường cơ sở.");
  },

  async getStaffClaimDetail(id) {
    const res = await apiClient.get(`/staff/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async recordIncidentReport(id, payload) {
    const res = await apiClient.post(
      `/staff/compensation-claims/${enc(id)}/incident-report`,
      payload
    );
    return unwrapRequired(res, "Không thể lưu biên bản hiện trường.");
  },

  async addStaffEvidence(id, payload) {
    const res = await apiClient.post(
      `/staff/compensation-claims/${enc(id)}/evidences`,
      payload
    );
    return unwrapRequired(res, "Không thể đính kèm chứng cứ hiện trường.");
  },

  // ==========================================
  // 3. Facility Manager Endpoints (Assessment Only — No Final Approval/Payout)
  // ==========================================
  async getManagerFacilityClaims(facilityId, params = {}) {
    const res = await apiClient.get(
      `/manager/facilities/${enc(facilityId)}/compensation-claims`,
      { params: cleanParams(params) }
    );
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường của cơ sở.");
  },

  async getManagerClaimDetail(id) {
    const res = await apiClient.get(`/manager/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async getManagerClaimAudit(id) {
    const res = await apiClient.get(`/manager/compensation-claims/${enc(id)}/audit`);
    return unwrap(res, "Không thể tải lịch sử kiểm toán hồ sơ.") ?? [];
  },

  async addManagerEvidence(id, payload) {
    const res = await apiClient.post(
      `/manager/compensation-claims/${enc(id)}/evidences`,
      payload
    );
    return unwrapRequired(res, "Không thể đính kèm chứng cứ.");
  },

  async assessClaim(id, payload) {
    const res = await apiClient.put(
      `/manager/compensation-claims/${enc(id)}/assessment`,
      payload
    );
    return unwrapRequired(res, "Không thể lưu đánh giá hồ sơ bồi thường.");
  },

  // ==========================================
  // 4. Business Operations Manager Endpoints (Independent Final Approval & Payout)
  // ==========================================
  async getOperationsClaims(params = {}) {
    const res = await apiClient.get("/v1/operations/compensation-claims", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường toàn hệ thống.");
  },

  async getOperationsClaimDetail(id) {
    const res = await apiClient.get(`/v1/operations/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async getOperationsClaimAudit(id) {
    const res = await apiClient.get(`/v1/operations/compensation-claims/${enc(id)}/audit`);
    return unwrap(res, "Không thể tải lịch sử kiểm toán hồ sơ.") ?? [];
  },

  async decideFinalClaim(id, payload) {
    const res = await apiClient.put(
      `/v1/operations/compensation-claims/${enc(id)}/final-decision`,
      payload
    );
    return unwrapRequired(res, "Không thể ghi nhận quyết định cuối cùng.");
  },

  async recordPayout(id, payload) {
    const res = await apiClient.post(
      `/v1/operations/compensation-claims/${enc(id)}/payout`,
      payload
    );
    return unwrapRequired(res, "Không thể ghi nhận chi trả bồi thường.");
  },

  // ==========================================
  // 5. System Administrator Audit Endpoints (Strictly Read-Only)
  // ==========================================
  async getAdminClaimsAudit(params = {}) {
    const res = await apiClient.get("/admin/compensation-claims", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường (Audit).");
  },

  async getAdminClaimDetailAudit(id) {
    const res = await apiClient.get(`/admin/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường (Audit).");
  },

  async getAdminClaimAuditTrail(id) {
    const res = await apiClient.get(`/admin/compensation-claims/${enc(id)}/audit`);
    return unwrap(res, "Không thể tải lịch sử kiểm toán hồ sơ.") ?? [];
  },
};

export default compensationClaimService;
