import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LEAD_STAGES } from '../utils/leadMeta';
import { formatCurrency } from '../utils/formatCurrency';

const STAGE_BAR_COLORS = {
  New: '#64748b',
  Contacted: '#0284c7',
  Qualified: '#2563eb',
  Proposal: '#4f46e5',
  Negotiation: '#d97706',
  Converted: '#059669',
  Lost: '#e11d48',
};

const TIER_COLORS = {
  Low: '#64748b',
  Medium: '#d97706',
  High: '#059669',
};

function StageTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{row.stage}</p>
      <p className="mt-0.5 tabular-nums text-slate-600">
        {row.count} {row.count === 1 ? 'deal' : 'deals'} · {formatCurrency(row.value)}
      </p>
    </div>
  );
}

function IntentTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{row.label}</p>
      <p className="mt-0.5 tabular-nums text-slate-600">
        {row.count} {row.count === 1 ? 'account' : 'accounts'}
      </p>
    </div>
  );
}

export function OverviewCharts({ leads = [], companies = [], loading = false }) {
  const stageData = LEAD_STAGES.map((stage) => {
    const matching = leads.filter((l) => l.stage === stage);
    return {
      stage,
      count: matching.length,
      value: matching.reduce((sum, l) => sum + (Number(l.estimatedValue) || 0), 0),
    };
  });

  const tierData = [
    {
      tier: 'High',
      label: 'High (70–100)',
      count: companies.filter((c) => Number(c.intentScore) >= 70).length,
    },
    {
      tier: 'Medium',
      label: 'Medium (40–69)',
      count: companies.filter((c) => Number(c.intentScore) >= 40 && Number(c.intentScore) < 70)
        .length,
    },
    {
      tier: 'Low',
      label: 'Low (0–39)',
      count: companies.filter((c) => Number(c.intentScore) < 40).length,
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-label="Analytics charts">
      <div className="mp-panel p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Pipeline stage distribution</h2>
            <p className="text-xs text-slate-500">Live deal count and INR value across 7 stages</p>
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500">
            {leads.length} total
          </span>
        </div>

        {loading ? (
          <div className="mt-4 h-60 rounded-lg bg-slate-100 animate-pulse" aria-hidden="true" />
        ) : (
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<StageTooltip />} cursor={{ fill: '#f8fafc' }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {stageData.map((entry) => (
                    <Cell key={entry.stage} fill={STAGE_BAR_COLORS[entry.stage] || '#1d4ed8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="mp-panel p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Buying intent distribution</h2>
            <p className="text-xs text-slate-500">Active accounts grouped by 0–100 intent tier</p>
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500">
            {companies.length} accounts
          </span>
        </div>

        {loading ? (
          <div className="mt-4 h-60 rounded-lg bg-slate-100 animate-pulse" aria-hidden="true" />
        ) : (
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tierData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<IntentTooltip />} cursor={{ fill: '#f8fafc' }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={52}>
                  {tierData.map((entry) => (
                    <Cell key={entry.tier} fill={TIER_COLORS[entry.tier] || '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
