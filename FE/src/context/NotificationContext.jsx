import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { NOTIFICATION_PAGINATION } from "../constants/notificationConstants";
import notificationApi from "../services/api/notificationApi";
import { useAuth } from "./AuthContext";
import { useSignalR } from "./SignalRContext";

const NotificationContext = createContext({
  items: [],
  unreadCount: 0,
  loading: false,
  refreshInbox: async () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
});

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const { subscribe } = useSignalR();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refreshInbox = useCallback(async () => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const [countRes, pageRes] = await Promise.all([
        notificationApi.getUnreadCount(),
        notificationApi.getNotifications({
          pageNumber: NOTIFICATION_PAGINATION.DEFAULT_PAGE,
          pageSize: NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
        }),
      ]);
      setItems(Array.isArray(pageRes?.items) ? pageRes.items : []);
      setUnreadCount(Number.isFinite(countRes) ? countRes : Number(pageRes?.unreadCount ?? 0));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      return;
    }
    refreshInbox();
  }, [user, refreshInbox]);

  useEffect(() => {
    if (!user || typeof subscribe !== "function") return;
    const unsub1 = subscribe("NotificationReceived", () => {
      refreshInbox();
    });
    const unsub2 = subscribe("ReceiveNotification", () => {
      refreshInbox();
    });
    return () => {
      unsub1?.();
      unsub2?.();
    };
  }, [user, subscribe, refreshInbox]);

  const markAsRead = useCallback(async (id) => {
    if (!id) return;
    let previousItems = [];
    let wasUnread = false;

    setItems((prev) => {
      previousItems = prev;
      return prev.map((item) => {
        if (item.id === id) {
          wasUnread = !item.isRead;
          return { ...item, isRead: true, readAt: item.readAt || new Date().toISOString() };
        }
        return item;
      });
    });

    if (wasUnread) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }

    try {
      const updated = await notificationApi.markAsRead(id);
      if (updated?.id) {
        setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      }
    } catch {
      setItems(previousItems);
      if (wasUnread) {
        setUnreadCount((prev) => prev + 1);
      }
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const previousItems = items;
    const previousUnread = unreadCount;

    setItems((prev) =>
      prev.map((item) => (item.isRead ? item : { ...item, isRead: true, readAt: new Date().toISOString() }))
    );
    setUnreadCount(0);

    try {
      await notificationApi.markAllAsRead();
    } catch {
      setItems(previousItems);
      setUnreadCount(previousUnread);
    }
  }, [items, unreadCount]);

  return (
    <NotificationContext.Provider
      value={{
        items,
        unreadCount,
        loading,
        refreshInbox,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
