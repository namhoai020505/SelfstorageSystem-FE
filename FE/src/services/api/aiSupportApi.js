import apiClient from "../../api/apiClient";
import { unwrapRequired } from "./apiResponse";

const AI_CHAT_TIMEOUT_MS = 45000;

export function isAiRequestCanceled(err) {
  if (!err) return false;
  return (
    err?.code === "ERR_CANCELED" ||
    err?.name === "CanceledError" ||
    err?.name === "AbortError" ||
    err?.raw?.code === "ERR_CANCELED" ||
    err?.raw?.name === "CanceledError" ||
    err?.raw?.name === "AbortError"
  );
}

const aiSupportApi = {
  async getGreeting(language = "vi", { signal } = {}) {
    const res = await apiClient.get("/v1/ai-support/greeting", {
      params: { language },
      signal,
    });
    return unwrapRequired(res, "Không thể tải lời chào trợ lý AI.");
  },

  async chat({ message, history, facilityId, language = "vi" }, { signal } = {}) {
    const payload = {
      message,
      language,
    };

    if (Array.isArray(history) && history.length > 0) {
      payload.history = history;
    }

    if (Number.isInteger(facilityId) && facilityId > 0) {
      payload.facilityId = facilityId;
    }

    const res = await apiClient.post("/v1/ai-support/chat", payload, {
      signal,
      timeout: AI_CHAT_TIMEOUT_MS,
    });
    return unwrapRequired(res, "Không thể nhận phản hồi từ trợ lý AI.");
  },
};

export default aiSupportApi;
