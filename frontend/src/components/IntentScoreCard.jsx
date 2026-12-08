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

  const clamped = Math.min(100, Math.max(0, score));
  const arcLen = Math.PI * 60;
  const offset = arcLen - (clamped / 100) * arcLen;
  const strokeColor =
    tier.label === 'High' ? '#059669' : tier.label === 'Medium' ? '#d97706' : '#64748b';
  const segments = [
    { label: 'Homepage', val: breakdown.homepage_visit || 0, color: '#64748b' },
    { label: 'Product', val: breakdown.product_visit || 0, color: '#0284c7' },
    { label: 'Pricing', val: breakdown.pricing_visit || 0, color: '#2563eb' },
    { label: 'Brochure', val: breakdown.brochure_download || 0, color: '#4f46e5' },
    { label: 'Contact', val: breakdown.contact_form || 0, color: '#059669' },
    { label: 'Repeat', val: breakdown.repeat_visit_bonus || 0, color: '#d97706' },
  ];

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
    <section className="mp-panel p-6 mp-intent-gauge-card">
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

      <div className="mp-intent-gauge-wrap">
        <svg viewBox="0 0 160 92" className="w-40 h-24" aria-hidden="true">
          <path className="mp-intent-arc-bg" d="M 20 80 A 60 60 0 0 1 140 80" />
          <path
            className="mp-intent-arc-fill"
            d="M 20 80 A 60 60 0 0 1 140 80"
            stroke={strokeColor}
            strokeDasharray={arcLen}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="mp-intent-gauge-center">
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
              {score}
            </span>
            <span className="text-xs tabular-nums text-slate-500">/100</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${tier.classes}`}
          >
            {tier.label === 'High' && <Flame className="h-3 w-3" aria-hidden="true" />}
            <span>{tier.label} intent</span>
          </span>
        </div>
      </div>

      <div className="mp-intent-stack" aria-hidden="true">
        {segments.map((seg) =>
          seg.val > 0 ? (
            <div
              key={seg.label}
              title={`${seg.label}: +${seg.val}`}
              style={{
                flexGrow: seg.val,
                flexBasis: 0,
                backgroundColor: seg.color,
              }}
            />
          ) : null
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}

      <dl className="space-y-1.5 border-t border-slate-100 pt-3">
        {BREAKDOWN_ROWS.map((row) => (
          <div key={row.key} className="mp-intent-row">
            <dt>{row.label}</dt>
            <dd className="font-medium tabular-nums text-slate-900">+{breakdown[row.key] || 0}</dd>
          </div>
        ))}
        <div className="mp-intent-row pt-0.5">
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
