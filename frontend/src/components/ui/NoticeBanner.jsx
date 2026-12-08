import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';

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

let nextToastId = 0;
let toastQueue = [];
let mountedHosts = [];
let snapshot = { toasts: toastQueue, primaryHost: null };
const listeners = new Set();

function emitChange() {
  snapshot = {
    toasts: toastQueue,
    primaryHost: mountedHosts[0] ?? null,
  };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

function registerHost(hostId) {
  if (!mountedHosts.includes(hostId)) {
    mountedHosts = [...mountedHosts, hostId];
    emitChange();
  }
}

function unregisterHost(hostId) {
  if (mountedHosts.includes(hostId)) {
    mountedHosts = mountedHosts.filter((id) => id !== hostId);
    emitChange();
  }
}

function pushToast({ type, text }, onQueueEmptyRef) {
  const id = ++nextToastId;
  toastQueue = [...toastQueue, { id, type: type || 'error', text, closing: false }];
  emitChange();

  setTimeout(() => {
    toastQueue = toastQueue.map((item) => (item.id === id ? { ...item, closing: true } : item));
    emitChange();
  }, AUTO_DISMISS_MS - EXIT_ANIMATION_MS);

  setTimeout(() => {
    toastQueue = toastQueue.filter((item) => item.id !== id);
    emitChange();
    if (toastQueue.length === 0) {
      onQueueEmptyRef.current?.();
    }
  }, AUTO_DISMISS_MS);
}

export function NoticeBanner({ notice, onDismiss }) {
  const hostId = useId();
  const { toasts, primaryHost } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const lastSeenNoticeRef = useRef(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    registerHost(hostId);
    return () => unregisterHost(hostId);
  }, [hostId]);

  useEffect(() => {
    if (!notice?.text || notice === lastSeenNoticeRef.current) return;
    lastSeenNoticeRef.current = notice;
    pushToast(notice, onDismissRef);
  }, [notice]);

  if (primaryHost !== hostId || toasts.length === 0) return null;

  const stack = (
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
            <span className="mp-toast-text">{item.text}</span>
            <span className="mp-toast-progress" aria-hidden="true" />
          </div>
        );
      })}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(stack, document.body) : stack;
}
