import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { queryClient } from '../lib/queryClient';
import { createInvalidationBatcher } from '../lib/cacheInvalidation';
import { getEntityPath } from '../utils/notificationMeta';
import { NotificationContext } from './notification-context';

const SOCKET_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
  /\/api\/?$/,
  ''
);

export function NotificationProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const hasConnectedOnceRef = useRef(false);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await axiosClient.get('/notifications', { params: { limit: 30 } });
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Silent fallback on background refresh failure.
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  const markAsRead = useCallback(async (id) => {
    try {
      await axiosClient.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore transient error; state remains unchanged.
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await axiosClient.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error.
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      hasConnectedOnceRef.current = false;
      return undefined;
    }

    const batcher = createInvalidationBatcher(queryClient, 150);

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      refreshNotifications();
      if (hasConnectedOnceRef.current) {
        queryClient.invalidateQueries({ refetchType: 'active' });
      }
      hasConnectedOnceRef.current = true;
    });

    socket.on('cache:invalidate', (payload) => {
      batcher.schedule(payload?.resources);
    });

    socket.on('notification:new', (notif) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev];
      });
      setUnreadCount((count) => count + 1);
      showToast({
        type: notif.type === 'task_due_soon' ? 'warning' : 'success',
        text: notif.message,
        onClick: async () => {
          await markAsRead(notif.id);
          navigate(getEntityPath(notif));
        },
      });
    });

    return () => {
      batcher.cancel();
      socket.disconnect();
    };
  }, [isAuthenticated, token, refreshNotifications, showToast, markAsRead, navigate]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
    }),
    [notifications, unreadCount, refreshNotifications, markAsRead, markAllAsRead]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
