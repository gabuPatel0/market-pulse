import { AlertCircle, CheckCircle2, Clock, X } from 'lucide-react';

const TONE_MAP = {
  success: {
    box: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    icon: CheckCircle2,
    iconColor: 'text-emerald-700',
    role: 'status',
  },
  error: {
    box: 'border-rose-200 bg-rose-50 text-rose-950',
    icon: AlertCircle,
    iconColor: 'text-rose-700',
    role: 'alert',
  },
  warning: {
    box: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: Clock,
    iconColor: 'text-amber-700',
    role: 'status',
  },
};

export function NoticeBanner({ notice, onDismiss, className = '' }) {
  if (!notice?.text) return null;
  const meta = TONE_MAP[notice.type] || TONE_MAP.error;
  const Icon = meta.icon;

  return (
    <div
      role={meta.role}
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${meta.box} ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconColor}`} aria-hidden="true" />
        <span>{notice.text}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-0.5 text-current/70 hover:bg-black/5 hover:text-current"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
