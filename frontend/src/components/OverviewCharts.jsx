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
      range: '70–100',
      count: companies.filter((c) => Number(c.intentScore) >= 70).length,
    },
    {
      tier: 'Medium',
      range: '40–69',
      count: companies.filter((c) => Number(c.intentScore) >= 40 && Number(c.intentScore) < 70)
        .length,
    },
    {
      tier: 'Low',
      range: '0–39',
      count: companies.filter((c) => Number(c.intentScore) < 40).length,
    },
  ];

  const maxStageCount = Math.max(1, ...stageData.map((r) => r.count));

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-label="Analytics charts">
      <div className="mp-panel p-5 mp-pipeline-funnel">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Pipeline stage distribution</h2>
            <p className="text-xs text-slate-500">Horizontal funnel by stage and INR value</p>
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500">
            {leads.length} total
          </span>
        </div>

        {loading ? (
          <div className="mt-4 h-60 rounded-lg bg-slate-100 animate-pulse" aria-hidden="true" />
        ) : (
          <div className="mp-pipeline-list">
            {stageData.map((row) => {
              const widthPct =
                row.count > 0 ? Math.max(10, Math.round((row.count / maxStageCount) * 100)) : 0;
              const color = STAGE_BAR_COLORS[row.stage] || '#1d4ed8';
              return (
                <div
                  key={row.stage}
                  className={`mp-pipeline-row ${row.stage === 'Lost' ? 'mp-pipeline-lost' : ''}`}
                >
                  <span className="mp-pipeline-stage">
                    <span
                      className="mp-pipeline-dot"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span>{row.stage}</span>
                  </span>
                  <div className="mp-pipeline-track">
                    <div
                      className="mp-pipeline-fill"
                      style={{
                        backgroundColor: color,
                        width: `${widthPct}%`,
                      }}
                    />
                    <span className="mp-pipeline-count">{row.count}</span>
                  </div>
                  <span className="mp-pipeline-val">{formatCurrency(row.value)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mp-panel p-5 mp-intent-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Buying intent distribution</h2>
            <p className="text-xs text-slate-500">Accounts plotted along the 0–100 intent scale</p>
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500">
            {companies.length} accounts
          </span>
        </div>

        {loading ? (
          <div className="mt-4 h-60 rounded-lg bg-slate-100 animate-pulse" aria-hidden="true" />
        ) : (
          <div>
            <div className="mp-intent-spectrum">
              <div className="mp-intent-axis-labels">
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
              </div>
              <div className="mp-intent-track">
                <div className="mp-intent-zone" />
                <div className="mp-intent-zone" />
                <div className="mp-intent-zone" />
                {companies.map((c, idx) => {
                  const score = Math.max(0, Math.min(100, Number(c.intentScore) || 0));
                  const color =
                    score >= 70
                      ? TIER_COLORS.High
                      : score >= 40
                        ? TIER_COLORS.Medium
                        : TIER_COLORS.Low;
                  const clampedLeft = Math.max(2, Math.min(98, score));
                  return (
                    <span
                      key={c._id || `${c.name}-${idx}`}
                      tabIndex={0}
                      className="mp-intent-pin"
                      data-flip={score >= 60 ? 'left' : 'right'}
                      aria-label={`${c.name || 'Account'}: ${score}`}
                      style={{ left: `${clampedLeft}%`, color }}
                    >
                      <span className="mp-intent-circle" style={{ backgroundColor: color }} />
                      <span className="mp-intent-stem" style={{ backgroundColor: color }} />
                      <span className="mp-intent-flag">
                        {c.name || 'Account'} · <span className="font-mono">{score}</span>
                      </span>
                    </span>
                  );
                })}
              </div>
              <div className="mp-intent-scale">
                <span>0</span>
                <span>40</span>
                <span>70</span>
                <span>100</span>
              </div>
            </div>

            <div className="mp-intent-tiers">
              {tierData.map((row, idx) => (
                <div
                  key={row.tier}
                  className="mp-intent-tier mp-intent-tier-animated"
                  style={{ '--tier-i': idx }}
                >
                  <div className="mp-intent-tier-inner">
                    <div className="mp-intent-tier-head">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: TIER_COLORS[row.tier] || '#64748b' }}
                        aria-hidden="true"
                      />
                      <span>{row.tier}</span>
                    </div>
                    <div className="mp-intent-tier-val">{row.count}</div>
                    <div className="mp-intent-tier-range">{row.range}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
