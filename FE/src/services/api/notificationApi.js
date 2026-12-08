import apiClient from "../../api/apiClient";
import { NOTIFICATION_ENDPOINTS, NOTIFICATION_PAGINATION } from "../../constants/notificationConstants";
import { unwrap, unwrapRequired } from "./apiResponse";

const EMPTY_PAGE = {
  items: [],
  totalCount: 0,
  unreadCount: 0,
  pageNumber: NOTIFICATION_PAGINATION.DEFAULT_PAGE,
  pageSize: NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
  totalPages: 0,
};

const notificationApi = {
  async getNotifications({
    pageNumber = NOTIFICATION_PAGINATION.DEFAULT_PAGE,
    pageSize = NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
    unreadOnly,
    templateCode,
  } = {}) {
    try {
      const params = { pageNumber, pageSize };
      if (typeof unreadOnly === "boolean") params.unreadOnly = unreadOnly;
      if (templateCode) params.templateCode = templateCode;

      const res = await apiClient.get(NOTIFICATION_ENDPOINTS.LIST, { params });
      const data = unwrap(res, "Unable to load notifications.");
      if (!data || !Array.isArray(data.items)) return EMPTY_PAGE;
      return data;
    } catch {
      return EMPTY_PAGE;
    }
  },

  async getUnreadCount() {
    try {
      const res = await apiClient.get(NOTIFICATION_ENDPOINTS.UNREAD_COUNT);
      const data = unwrap(res, "Unable to load unread count.");
      return Number(data?.unreadCount ?? 0);
    } catch {
      return 0;
    }
  },

  async markAsRead(id) {
    const res = await apiClient.patch(NOTIFICATION_ENDPOINTS.MARK_READ(id));
    return unwrapRequired(res, "Unable to mark notification as read.");
  },

  async markAllAsRead() {
    const res = await apiClient.patch(NOTIFICATION_ENDPOINTS.MARK_ALL_READ);
    return unwrapRequired(res, "Unable to mark all notifications as read.");
  },
};

export default notificationApi;
