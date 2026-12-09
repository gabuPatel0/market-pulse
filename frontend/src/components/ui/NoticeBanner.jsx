import { AlertCircle, CheckCircle2, Clock, X } from 'lucide-react';

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    container: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    iconColor: 'text-emerald-700',
    role: 'status',
  },
  error: {
    icon: AlertCircle,
    container: 'border-rose-200 bg-rose-50 text-rose-950',
    iconColor: 'text-rose-700',
    role: 'alert',
  },
  warning: {
    icon: Clock,
    container: 'border-amber-200 bg-amber-50 text-amber-950',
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
      className={`flex items-start justify-between gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${meta.container} ${className}`.trim()}
    >
      <div className="flex items-start gap-2 min-w-0">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconColor}`} aria-hidden="true" />
        <span className="leading-snug">{notice.text}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
