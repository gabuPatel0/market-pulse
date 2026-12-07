import { Download, Globe, Package, Send, Tag } from 'lucide-react';

export const ACTIVITY_META = {
  homepage_visit: {
    label: 'Homepage visit',
    icon: Globe,
    badge: 'border-slate-200 bg-slate-100 text-slate-800',
  },
  product_visit: {
    label: 'Product visit',
    icon: Package,
    badge: 'border-sky-200 bg-sky-50 text-sky-900',
  },
  pricing_visit: {
    label: 'Pricing visit',
    icon: Tag,
    badge: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  brochure_download: {
    label: 'Brochure download',
    icon: Download,
    badge: 'border-teal-300 bg-teal-50 text-teal-900',
  },
  contact_form: {
    label: 'Contact form',
    icon: Send,
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
};

export const ACTIVITY_TYPES = Object.keys(ACTIVITY_META);
