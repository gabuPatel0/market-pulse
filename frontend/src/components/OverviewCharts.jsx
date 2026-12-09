import { LEAD_STAGES } from '../utils/leadMeta';
import { getIntentTier, INTENT_TIERS } from '../utils/companyMeta';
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

export function OverviewCharts({
  stageSummary = [],
  intentSummary = { total: 0, tiers: {}, scoreBuckets: [] },
  loading = false,
}) {
  const stageMap = new Map(stageSummary.map((row) => [row.stage, row]));
  const stageData = LEAD_STAGES.map((stage) => ({
    stage,
    count: Number(stageMap.get(stage)?.count) || 0,
    value: Number(stageMap.get(stage)?.value) || 0,
  }));

  const totalLeads = stageData.reduce((sum, r) => sum + r.count, 0);
  const totalAccounts = Number(intentSummary?.total) || 0;
  const scoreBuckets = intentSummary?.scoreBuckets || [];
  const tierCounts = intentSummary?.tiers || {};

  const tierData = ['High', 'Medium', 'Low'].map((tier) => ({
    tier,
    range: INTENT_TIERS[tier].range,
    color: INTENT_TIERS[tier].color,
    count: Number(tierCounts[tier]) || 0,
  }));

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
            {totalLeads} total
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
            {totalAccounts} accounts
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
                {scoreBuckets.map((bucket) => {
                  const score = Math.max(0, Math.min(100, Number(bucket.score) || 0));
                  const count = Number(bucket.count) || 1;
                  const { color } = getIntentTier(score);
                  const clampedLeft = Math.max(2, Math.min(98, score));
                  const summaryLabel =
                    count === 1
                      ? bucket.sampleName || 'Account'
                      : `${count} accounts (${bucket.sampleName || 'Account'})`;
                  return (
                    <span
                      key={score}
                      tabIndex={0}
                      className="mp-intent-pin"
                      data-flip={score >= 60 ? 'left' : 'right'}
                      aria-label={`${summaryLabel}: ${score}`}
                      style={{ left: `${clampedLeft}%`, color }}
                    >
                      <span className="mp-intent-circle" style={{ backgroundColor: color }} />
                      <span className="mp-intent-stem" style={{ backgroundColor: color }} />
                      <span className="mp-intent-flag">
                        {summaryLabel} · <span className="font-mono">{score}</span>
                      </span>
                    </span>
                  );
                })}
              </div>
              <div className="mp-intent-scale">
                <span>{INTENT_TIERS.Low.min}</span>
                <span>{INTENT_TIERS.Medium.min}</span>
                <span>{INTENT_TIERS.High.min}</span>
                <span>{INTENT_TIERS.High.max}</span>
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
                        style={{ backgroundColor: row.color }}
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
