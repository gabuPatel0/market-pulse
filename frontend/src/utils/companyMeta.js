export const deriveSizePreview = (employeeCount) => {
  const count = Number(employeeCount);
  if (!Number.isFinite(count) || count < 1) return null;
  if (count <= 49) return 'Small';
  if (count <= 249) return 'Medium';
  return 'Large';
};

export const INTENT_TIERS = {
  High: { min: 70, max: 100, range: '70–100', color: '#059669' },
  Medium: { min: 40, max: 69, range: '40–69', color: '#d97706' },
  Low: { min: 0, max: 39, range: '0–39', color: '#64748b' },
};

export const getIntentTier = (score = 0) => {
  if (score >= INTENT_TIERS.High.min) {
    return {
      label: 'High',
      color: INTENT_TIERS.High.color,
      classes: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    };
  }
  if (score >= INTENT_TIERS.Medium.min) {
    return {
      label: 'Medium',
      color: INTENT_TIERS.Medium.color,
      classes: 'border-amber-300 bg-amber-50 text-amber-900',
    };
  }
  return {
    label: 'Low',
    color: INTENT_TIERS.Low.color,
    classes: 'border-slate-200 bg-slate-100 text-slate-700',
  };
};

export const SIZE_BADGE_CLASSES = {
  Small: 'border-slate-200 bg-slate-50 text-slate-700',
  Medium: 'border-sky-200 bg-sky-50 text-sky-900',
  Large: 'border-blue-200 bg-blue-50 text-blue-800',
};
