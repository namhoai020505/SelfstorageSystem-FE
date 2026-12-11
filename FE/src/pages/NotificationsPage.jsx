import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useNotifications } from "../context/NotificationContext";
import notificationApi from "../services/api/notificationApi";
import {
  ADMIN_ROLES,
  CUSTOMER_ROLES,
  MANAGER_ROLES,
  OPERATIONS_ROLES,
  STAFF_ROLES,
  getDefaultRouteForUser,
  hasAnyRole,
} from "../constants/roles";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_PAGINATION,
  formatRelativeTime,
  getNotificationMeta,
  resolveNotificationTarget,
} from "../constants/notificationConstants";

const COLOR_BADGE_MAP = {
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { items: contextItems, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();

  const userRoles = user?.roles || [];
  const isInternalEmployee =
    hasAnyRole(userRoles, [...ADMIN_ROLES, ...OPERATIONS_ROLES, ...MANAGER_ROLES, ...STAFF_ROLES]) &&
    !hasAnyRole(userRoles, CUSTOMER_ROLES);
  const defaultHomeRoute = user ? getDefaultRouteForUser(user) : "/";

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState(NOTIFICATION_CATEGORIES.ALL);
  const [pageNumber, setPageNumber] = useState(NOTIFICATION_PAGINATION.DEFAULT_PAGE);
  const [pageData, setPageData] = useState({
    items: [],
    totalCount: 0,
    totalPages: 1,
    pageNumber: 1,
    pageSize: NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
  });
  const [loading, setLoading] = useState(true);

  const loadPage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationApi.getNotifications({
        pageNumber,
        pageSize: NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
        unreadOnly: unreadOnly ? true : undefined,
      });
      setPageData(res);
    } finally {
      setLoading(false);
    }
  }, [pageNumber, unreadOnly]);

  useEffect(() => {
    loadPage();
  }, [loadPage, contextItems?.[0]?.id]);

  const filteredItems = useMemo(() => {
    const list = pageData.items || [];
    if (category === NOTIFICATION_CATEGORIES.ALL) return list;
    return list.filter((item) => getNotificationMeta(item.templateCode).category === category);
  }, [pageData.items, category]);

  const handleOpenItem = async (item) => {
    if (!item.isRead) {
      await markAsRead(item.id);
      setPageData((prev) => ({
        ...prev,
        items: prev.items.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)),
      }));
    }
    navigate(resolveNotificationTarget(item, user?.roles));
  };

  const handleMarkAll = async () => {
    await markAllAsRead();
    setPageData((prev) => ({
      ...prev,
      items: prev.items.map((entry) => ({ ...entry, isRead: true })),
    }));
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-900 dark:text-zinc-100">
      <PageBackground />
      <Header active="notifications" hideCustomerNav={isInternalEmployee} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        {isInternalEmployee && (
          <div>
            <Link
              to={defaultHomeRoute}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold text-zinc-700 shadow-2xs hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition"
            >
              {lang === "vi" ? "← Quay về bảng điều khiển" : "← Back to Dashboard"}
            </Link>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">{t("notifications.inbox_title", "Hộp thư thông báo")}</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("notifications.unread_summary", "Chưa đọc")}:{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">{unreadCount}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold text-zinc-800 shadow-xs hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-default"
          >
            <CheckCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            {t("notifications.mark_all_read", "Đánh dấu đã đọc tất cả")}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white/90 p-3 dark:border-zinc-800 dark:bg-zinc-900/90">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setCategory(NOTIFICATION_CATEGORIES.ALL)}
              className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                category === NOTIFICATION_CATEGORIES.ALL
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              }`}
            >
              {t("common.all", "Tất cả")}
            </button>
            {Object.entries(NOTIFICATION_CATEGORY_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                  category === key
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                {lang === "en" ? meta.labelEn || meta.label : meta.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                setUnreadOnly(e.target.checked);
                setPageNumber(1);
              }}
              className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
            />
            {t("notifications.unread_only", "Chỉ hiện chưa đọc")}
          </label>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white/95 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/95 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-xs text-zinc-500">{t("common.loading", "Đang tải...")}</div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              {t("notifications.empty", "Không có thông báo nào phù hợp.")}
            </div>
          ) : (
            filteredItems.map((item) => {
              const meta = getNotificationMeta(item.templateCode);
              const iconClass = COLOR_BADGE_MAP[meta.color] || COLOR_BADGE_MAP.blue;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={`w-full text-left px-5 py-4 flex items-start gap-3.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/70 cursor-pointer ${
                    !item.isRead ? "bg-blue-50/40 dark:bg-blue-950/20" : ""
                  }`}
                >
                  <div className="relative shrink-0 mt-0.5">
                    {!item.isRead && (
                      <span className="absolute -left-2.5 top-3.5 h-2 w-2 rounded-full bg-blue-600" />
                    )}
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconClass}`}>
                      <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className={`text-sm ${!item.isRead ? "font-bold text-zinc-900 dark:text-zinc-100" : "font-semibold text-zinc-700 dark:text-zinc-300"}`}>
                        {item.title}
                      </h2>
                      <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        {formatRelativeTime(item.createdAt, lang)}
                      </span>
                    </div>
                    {item.message && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{item.message}</p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {(pageData.totalPages || 1) > 1 && (
          <div className="flex items-center justify-center gap-2 text-xs font-bold">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer"
            >
              {t("common.prev", "Trước")}
            </button>
            <span className="text-zinc-600 dark:text-zinc-400">
              {pageNumber} / {pageData.totalPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= (pageData.totalPages || 1)}
              onClick={() => setPageNumber((p) => p + 1)}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer"
            >
              {t("common.next", "Sau")}
            </button>
          </div>
        )}
      </main>

      {!isInternalEmployee && <Footer />}
    </div>
  );
}
