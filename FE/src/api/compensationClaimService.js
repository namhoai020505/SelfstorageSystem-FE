import apiClient from "./apiClient";
import mediaService from "./mediaService";
import { enc, toList, unwrap, unwrapRequired } from "../services/api/apiResponse";

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
}

export const CLAIM_STATUS_LABELS = {
  submitted: "Đã gửi đơn",
  evidence_gathering: "Đang thu thập hiện trường",
  under_assessment: "Đang đánh giá",
  awaiting_final_approval: "Chờ duyệt cuối",
  escalated: "Đã chuyển cấp cao",
  approved: "Đã duyệt bồi thường",
  rejected: "Đã từ chối",
  partially_settled: "Đã chi trả một phần",
  settled: "Đã quyết toán xong",
  withdrawn: "Khách đã rút đơn",
};

export const OFFSET_CONSENT_LABELS = {
  none: "Không có đề xuất cấn trừ",
  pending_customer_consent: "Chờ khách xác nhận cấn trừ",
  consented: "Khách đã đồng ý cấn trừ",
  declined: "Khách từ chối cấn trừ (nhận chuyển khoản)",
};

export const EVIDENCE_DOCUMENT_TYPES = [
  { value: "photo", label: "Ảnh hiện trường / Hàng hóa" },
  { value: "video", label: "Video" },
  { value: "receipt", label: "Biên lai" },
  { value: "purchase_invoice", label: "Hóa đơn mua hàng" },
  { value: "incident_report", label: "Biên bản hiện trường" },
  { value: "inspection_record", label: "Biên bản kiểm tra" },
  { value: "offset_consent_proof", label: "Biên bản đồng thuận cấn trừ" },
  { value: "payout_proof", label: "Chứng từ chi trả (UNC)" },
  { value: "other", label: "Khác" },
];

export async function uploadClaimEvidenceFiles(files, documentType = "photo") {
  const fileList = Array.from(files || []).filter(Boolean);
  if (fileList.length === 0) return [];
  const uploaded = await mediaService.uploadMultiple(fileList);
  const results = Array.isArray(uploaded) ? uploaded : [uploaded];
  return results.map((item, idx) => {
    const file = fileList[idx];
    return {
      documentType,
      title: file?.name || `Evidence #${idx + 1}`,
      fileName: item?.fileName || file?.name || `evidence-${idx + 1}`,
      mimeType: item?.contentType || item?.mimeType || file?.type || "application/octet-stream",
      objectUrl: item?.url || item?.objectUrl || item?.path || "",
      fileSizeBytes: item?.size ?? item?.fileSizeBytes ?? file?.size ?? null,
    };
  });
}

export const compensationClaimService = {
  // ===== Media helper (shared for FE-A & FE-B) =====
  async uploadEvidenceFile(file) {
    const uploaded = await mediaService.upload(file);
    return {
      objectUrl: uploaded?.url || uploaded?.objectUrl || "",
      fileName: uploaded?.fileName || file.name,
      mimeType: uploaded?.contentType || uploaded?.mimeType || file.type || "application/octet-stream",
      fileSizeBytes: uploaded?.size ?? uploaded?.fileSizeBytes ?? file.size ?? null,
    };
  },

  // ===== Customer =====
  async createClaim(payload) {
    const res = await apiClient.post("/customer/compensation-claims", payload);
    return unwrapRequired(res, "Không thể gửi yêu cầu bồi thường.");
  },

  async getMyClaims(params = {}) {
    const res = await apiClient.get("/customer/compensation-claims", { params: cleanParams(params) });
    const data = unwrap(res, "Không thể tải danh sách yêu cầu bồi thường.");
    if (Array.isArray(data)) return { items: data, totalCount: data.length };
    return data || { items: [], totalCount: 0 };
  },

  async getMyClaimDetail(id) {
    const res = await apiClient.get(`/customer/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async addCustomerEvidence(id, payload) {
    const res = await apiClient.post(`/customer/compensation-claims/${enc(id)}/evidences`, payload);
    return unwrapRequired(res, "Không thể bổ sung chứng cứ.");
  },

  async respondOffsetConsent(id, payload) {
    const res = await apiClient.post(`/customer/compensation-claims/${enc(id)}/offset-consent`, payload);
    return unwrapRequired(res, "Không thể ghi nhận phản hồi đồng thuận cấn trừ.");
  },

  async withdrawClaim(id, reason) {
    const res = await apiClient.post(`/customer/compensation-claims/${enc(id)}/withdraw`, {
      reason: reason || null,
    });
    return unwrapRequired(res, "Không thể rút đơn bồi thường.");
  },

  // ===== Staff =====
  async getStaffClaims(params = {}) {
    const res = await apiClient.get("/staff/compensation-claims", { params: cleanParams(params) });
    const data = unwrap(res, "Không thể tải danh sách hồ sơ bồi thường.");
    if (Array.isArray(data)) return { items: data, totalCount: data.length };
    return data || { items: [], totalCount: 0 };
  },

  async getStaffClaimDetail(id) {
    const res = await apiClient.get(`/staff/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async recordIncidentReport(id, payload) {
    const res = await apiClient.post(`/staff/compensation-claims/${enc(id)}/incident-report`, payload);
    return unwrapRequired(res, "Không thể lưu biên bản hiện trường.");
  },

  async addStaffEvidence(id, payload) {
    const res = await apiClient.post(`/staff/compensation-claims/${enc(id)}/evidences`, payload);
    return unwrapRequired(res, "Không thể bổ sung chứng cứ.");
  },

  // ===== Manager (FE-A) =====
  async getManagerFacilityClaims(facilityId, params = {}) {
    const res = await apiClient.get(`/manager/facilities/${enc(facilityId)}/compensation-claims`, {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường của cơ sở.");
  },

  async getManagerClaimDetail(id) {
    const res = await apiClient.get(`/manager/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async getManagerClaimAudit(id) {
    const res = await apiClient.get(`/manager/compensation-claims/${enc(id)}/audit`);
    return toList(unwrap(res, "Không thể tải lịch sử kiểm toán hồ sơ."));
  },

  async addManagerEvidence(id, payload) {
    const res = await apiClient.post(`/manager/compensation-claims/${enc(id)}/evidences`, payload);
    return unwrapRequired(res, "Không thể bổ sung chứng cứ.");
  },

  async assessClaim(id, payload) {
    const res = await apiClient.put(`/manager/compensation-claims/${enc(id)}/assessment`, payload);
    return unwrapRequired(res, "Không thể lưu đánh giá bồi thường.");
  },

  // ===== Operations (FE-A) =====
  async getOperationsClaims(params = {}) {
    const res = await apiClient.get("/v1/operations/compensation-claims", { params: cleanParams(params) });
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường toàn hệ thống.");
  },

  async getOperationsClaimDetail(id) {
    const res = await apiClient.get(`/v1/operations/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường.");
  },

  async getOperationsClaimAudit(id) {
    const res = await apiClient.get(`/v1/operations/compensation-claims/${enc(id)}/audit`);
    return toList(unwrap(res, "Không thể tải lịch sử kiểm toán hồ sơ."));
  },

  async decideFinalClaim(id, payload) {
    const res = await apiClient.put(`/v1/operations/compensation-claims/${enc(id)}/final-decision`, payload);
    return unwrapRequired(res, "Không thể cập nhật quyết định duyệt cuối.");
  },

  async recordPayout(id, payload) {
    const res = await apiClient.post(`/v1/operations/compensation-claims/${enc(id)}/payout`, payload);
    return unwrapRequired(res, "Không thể ghi nhận chi trả bồi thường.");
  },

  // ===== Admin Audit (FE-A, read-only) =====
  async getAdminClaimsAudit(params = {}) {
    const res = await apiClient.get("/admin/compensation-claims", { params: cleanParams(params) });
    return unwrapRequired(res, "Không thể tải danh sách hồ sơ bồi thường (Audit).");
  },

  async getAdminClaimDetailAudit(id) {
    const res = await apiClient.get(`/admin/compensation-claims/${enc(id)}`);
    return unwrapRequired(res, "Không thể tải chi tiết hồ sơ bồi thường (Audit).");
  },

  async getAdminClaimAuditTrail(id) {
    const res = await apiClient.get(`/admin/compensation-claims/${enc(id)}/audit`);
    return toList(unwrap(res, "Không thể tải lịch sử kiểm toán hồ sơ."));
  },
};

export default compensationClaimService;
