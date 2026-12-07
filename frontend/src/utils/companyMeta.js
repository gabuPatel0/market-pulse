export const deriveSizePreview = (employeeCount) => {
  const count = Number(employeeCount);
  if (!Number.isFinite(count) || count < 1) return null;
  if (count <= 49) return 'Small';
  if (count <= 249) return 'Medium';
  return 'Large';
};

export const getIntentTier = (score = 0) => {
  if (score >= 70) {
    return {
      label: 'High',
      classes: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    };
  }
  if (score >= 40) {
    return {
      label: 'Medium',
      classes: 'border-amber-300 bg-amber-50 text-amber-900',
    };
  }
  return {
    label: 'Low',
    classes: 'border-slate-200 bg-slate-100 text-slate-700',
  };
};

export const SIZE_BADGE_CLASSES = {
  Small: 'border-slate-200 bg-slate-50 text-slate-700',
  Medium: 'border-sky-200 bg-sky-50 text-sky-900',
  Large: 'border-blue-200 bg-blue-50 text-blue-800',
};
