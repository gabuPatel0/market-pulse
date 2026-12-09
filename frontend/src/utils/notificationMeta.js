import { Clock, Flame, RefreshCw, Target, UserPlus } from 'lucide-react';

export const NOTIF_ICONS = {
  high_intent: { icon: Flame, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  lead_assigned: { icon: UserPlus, tone: 'text-blue-700 bg-blue-50 border-blue-200' },
  lead_status_changed: { icon: RefreshCw, tone: 'text-sky-700 bg-sky-50 border-sky-200' },
  campaign_target_reached: {
    icon: Target,
    tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  task_due_soon: { icon: Clock, tone: 'text-amber-700 bg-amber-50 border-amber-200' },
};

export const getEntityPath = (notif) => {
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
