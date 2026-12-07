import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Flame,
  RefreshCw,
  Target,
  UserPlus,
  X,
} from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';

const NOTIF_ICONS = {
  high_intent: { icon: Flame, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  lead_assigned: { icon: UserPlus, tone: 'text-blue-700 bg-blue-50 border-blue-200' },
  lead_status_changed: { icon: RefreshCw, tone: 'text-sky-700 bg-sky-50 border-sky-200' },
  campaign_target_reached: {
    icon: Target,
    tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  task_due_soon: { icon: Clock, tone: 'text-amber-700 bg-amber-50 border-amber-200' },
};

const getEntityPath = (notif) => {
  switch (notif.entityType) {
    case 'company':
      return `/companies/${notif.entityId}`;
    case 'lead':
      return `/leads/${notif.entityId}`;
    case 'campaign':
      return `/campaigns/${notif.entityId}`;
    case 'task':
      return '/tasks';
    default:
      return '/';
  }
};

const formatRelative = (dateStr) => {
  const diffMin = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
};

export function NotificationBell() {
  const { notifications, unreadCount, toasts, dismissToast, markAsRead, markAllAsRead } =
    useNotifications();
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open]);

  const handleNavigate = async (notif) => {
    if (!notif.isRead) {
      await markAsRead(notif.id);
    }
    setOpen(false);
    navigate(getEntityPath(notif));
  };

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={popoverId}
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-semibold tabular-nums text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
            <div
              id={popoverId}
              role="region"
              aria-label="Notifications panel"
              className="fixed right-4 top-16 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-[10px] border border-slate-200 bg-white shadow-lg overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-blue-800">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              <div className="max-h-96 overflow-y-auto overscroll-contain divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <p className="px-4 py-10 text-center text-xs text-slate-500">
                    No notifications yet. High-intent alerts and task reminders appear here.
                  </p>
                ) : (
                  notifications.map((notif) => {
                    const meta = NOTIF_ICONS[notif.type] || NOTIF_ICONS.lead_assigned;
                    const Icon = meta.icon;
                    return (
                      <div
                        key={notif.id}
                        className={`px-4 py-3 flex items-start gap-3 transition-colors ${
                          notif.isRead ? 'bg-white' : 'bg-blue-50/40'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${meta.tone}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <button
                          type="button"
                          onClick={() => handleNavigate(notif)}
                          className="flex-1 text-left min-w-0 rounded hover:text-blue-700"
                        >
                          <p
                            className={`text-xs leading-relaxed ${
                              notif.isRead ? 'text-slate-600' : 'font-medium text-slate-900'
                            }`}
                          >
                            {notif.message}
                          </p>
                          <span className="mt-1 block text-[11px] tabular-nums text-slate-500">
                            {formatRelative(notif.createdAt)}
                          </span>
                        </button>
                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => markAsRead(notif.id)}
                            title="Mark read"
                            aria-label="Mark notification read"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 pointer-events-none"
      >
        {toasts.map((t) => {
          const meta = NOTIF_ICONS[t.type] || NOTIF_ICONS.lead_assigned;
          const Icon = meta.icon;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start gap-2.5 rounded-[10px] border border-slate-200 bg-white p-3.5 text-xs shadow-md"
            >
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${meta.tone}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => {
                  dismissToast(t.id);
                  handleNavigate(t);
                }}
                className="flex-1 text-left font-medium text-slate-900 hover:text-blue-700"
              >
                {t.message}
              </button>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification toast"
                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
