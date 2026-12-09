import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Clock, X } from 'lucide-react';
import { ToastContext } from './toast-context';

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    iconColor: 'text-emerald-700',
    role: 'status',
  },
  error: {
    icon: AlertCircle,
    iconColor: 'text-rose-700',
    role: 'alert',
  },
  warning: {
    icon: Clock,
    iconColor: 'text-amber-700',
    role: 'status',
  },
};

const AUTO_DISMISS_MS = 4000;
const EXIT_ANIMATION_MS = 180;
const MAX_VISIBLE_TOASTS = 4;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(0);
  const timersRef = useRef(new Map());

  const clearToastTimers = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (!entry) return;
    if (entry.exitTimer) clearTimeout(entry.exitTimer);
    if (entry.removeTimer) clearTimeout(entry.removeTimer);
    timersRef.current.delete(id);
  }, []);

  const dismissToast = useCallback(
    (id) => {
      clearToastTimers(id);
      setToasts((prev) => prev.map((item) => (item.id === id ? { ...item, closing: true } : item)));
      const removeTimer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, EXIT_ANIMATION_MS);
      timersRef.current.set(id, { exitTimer: null, removeTimer });
    },
    [clearToastTimers]
  );

  const showToast = useCallback(
    ({ type = 'error', text, onClick = null }) => {
      if (!text) return null;
      const id = ++nextIdRef.current;

      setToasts((prev) => {
        const next = [...prev, { id, type, text, closing: false, onClick }];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          evicted.forEach((item) => clearToastTimers(item.id));
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      const exitTimer = setTimeout(() => {
        setToasts((prev) =>
          prev.map((item) => (item.id === id ? { ...item, closing: true } : item))
        );
      }, AUTO_DISMISS_MS - EXIT_ANIMATION_MS);

      const removeTimer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, AUTO_DISMISS_MS);

      timersRef.current.set(id, { exitTimer, removeTimer });
      return id;
    },
    [clearToastTimers]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(({ exitTimer, removeTimer }) => {
        if (exitTimer) clearTimeout(exitTimer);
        if (removeTimer) clearTimeout(removeTimer);
      });
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  const stack =
    toasts.length > 0 ? (
      <div className="mp-toast-stack" aria-live="polite">
        {toasts.map((item) => {
          const meta = TONE_MAP[item.type] || TONE_MAP.error;
          const Icon = meta.icon;
          return (
            <div
              key={item.id}
              role={meta.role}
              data-tone={item.type}
              data-closing={item.closing ? 'true' : undefined}
              className="mp-toast"
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.iconColor}`} aria-hidden="true" />
              {item.onClick ? (
                <button
                  type="button"
                  onClick={() => {
                    dismissToast(item.id);
                    item.onClick();
                  }}
                  className="mp-toast-text text-left hover:text-blue-700"
                >
                  {item.text}
                </button>
              ) : (
                <span className="mp-toast-text">{item.text}</span>
              )}
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                className="ml-0.5 shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
              <span className="mp-toast-progress" aria-hidden="true" />
            </div>
          );
        })}
      </div>
    ) : null;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {stack && (typeof document !== 'undefined' ? createPortal(stack, document.body) : stack)}
    </ToastContext.Provider>
  );
}
