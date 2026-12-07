import { useState } from 'react';
import { Flame, RefreshCw } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { getIntentTier } from '../utils/companyMeta';

const BREAKDOWN_ROWS = [
  { key: 'homepage_visit', label: 'Homepage visits' },
  { key: 'product_visit', label: 'Product visits' },
  { key: 'pricing_visit', label: 'Pricing visits' },
  { key: 'brochure_download', label: 'Brochure downloads' },
  { key: 'contact_form', label: 'Contact form' },
];

const BAR_COLOR = {
  High: 'bg-emerald-600',
  Medium: 'bg-amber-500',
  Low: 'bg-slate-400',
};

export function IntentScoreCard({
  company,
  openLeadsCount = 0,
  openValueFormatted = '₹0',
  onRecalculated,
}) {
  const { user } = useAuth();
  const canRecalculate = ['Admin', 'Sales Manager'].includes(user?.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const score = company.intentScore ?? 0;
  const tier = getIntentTier(score);
  const breakdown = company.scoreBreakdown || {};
  const bonusEarned = (breakdown.repeat_visit_bonus || 0) > 0;
  const rawTotal = breakdown.rawTotal ?? score;

  const handleRecalculate = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await axiosClient.post(`/companies/${company.id}/recalculate-score`);
      if (onRecalculated) {
        onRecalculated(res.data);
      }
    } catch (err) {
      setError(err.message || 'Unable to recalculate score');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mp-panel p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Buying intent score</h2>
        {canRecalculate && (
          <button
            type="button"
            disabled={busy}
            onClick={handleRecalculate}
            className="mp-btn-secondary px-2.5 py-1 text-xs"
          >
            <RefreshCw className={`h-3 w-3 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{busy ? 'Scoring…' : 'Recalculate'}</span>
          </button>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
          {score}
        </span>
        <span className="text-sm tabular-nums text-slate-500">/ 100</span>
        <span
          className={`ml-auto inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-medium ${tier.classes}`}
        >
          {tier.label === 'High' && <Flame className="h-3 w-3" aria-hidden="true" />}
          <span>{tier.label} intent</span>
        </span>
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="Buying intent score"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full transition-[width] duration-200 ease-out ${BAR_COLOR[tier.label]}`}
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>

      <dl className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
        {BREAKDOWN_ROWS.map((row) => (
          <div key={row.key} className="flex items-center justify-between text-slate-600">
            <dt>{row.label}</dt>
            <dd className="font-medium tabular-nums text-slate-900">+{breakdown[row.key] || 0}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1 text-slate-600">
          <dt className="flex items-center gap-1.5">
            <span>Repeat-visit bonus</span>
            {bonusEarned && (
              <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-emerald-900">
                3+ in 7d
              </span>
            )}
          </dt>
          <dd className="font-medium tabular-nums text-slate-900">
            +{breakdown.repeat_visit_bonus || 0}
          </dd>
        </div>
      </dl>

      {rawTotal > 100 && (
        <p className="text-[11px] text-slate-500 tabular-nums">
          Raw total {rawTotal} capped at 100.
        </p>
      )}

      <p className="border-t border-slate-100 pt-3 text-xs text-slate-600">
        Open leads:{' '}
        <span className="font-medium tabular-nums text-slate-900">{openLeadsCount}</span> (
        <span className="tabular-nums font-medium text-slate-900">{openValueFormatted}</span>)
      </p>
    </section>
  );
}
