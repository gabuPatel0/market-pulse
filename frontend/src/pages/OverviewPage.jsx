import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, Flame, Megaphone } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency } from '../utils/formatCurrency';
import { getIntentTier } from '../utils/companyMeta';
import { STAGE_BADGE_CLASSES } from '../utils/leadMeta';
import { OverviewCharts } from '../components/OverviewCharts';

export function OverviewPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState({ state: 'loading', db: '', message: '' });
  const [highIntentAccounts, setHighIntentAccounts] = useState([]);
  const [highIntentTotal, setHighIntentTotal] = useState(0);
  const [allCompanies, setAllCompanies] = useState([]);
  const [openPipelineValue, setOpenPipelineValue] = useState(0);
  const [allLeads, setAllLeads] = useState([]);
  const [recentLeads, setRecentLeads] = useState([]);
  const [overdueTasks, setOverdueTasks] = useState([]);
  const [overdueTotal, setOverdueTotal] = useState(0);
  const [activeCampaigns, setActiveCampaigns] = useState([]);
  const [activeCampaignsTotal, setActiveCampaignsTotal] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      axiosClient.get('/health'),
      axiosClient.get('/companies', {
        params: { minIntentScore: 70, limit: 5, sortBy: 'intentScore', order: 'desc' },
      }),
      axiosClient.get('/leads', { params: { limit: 100, sortBy: 'createdAt', order: 'desc' } }),
      axiosClient.get('/tasks', { params: { overdue: 'true', limit: 5 } }),
      axiosClient.get('/campaigns', { params: { status: 'active', limit: 3 } }),
      axiosClient.get('/companies', {
        params: { limit: 100, sortBy: 'intentScore', order: 'desc' },
      }),
    ]).then(([healthRes, coRes, leadsRes, tasksRes, campRes, allCoRes]) => {
      if (!active) return;

      if (healthRes.status === 'fulfilled') {
        setHealth({
          state: 'ok',
          db: healthRes.value?.data?.db || 'connected',
          message: healthRes.value?.message || 'Service operational',
        });
      } else {
        setHealth({
          state: 'error',
          db: 'disconnected',
          message: healthRes.reason?.message || 'Unable to reach backend',
        });
      }

      if (coRes.status === 'fulfilled') {
        setHighIntentAccounts(coRes.value?.data?.companies || []);
        setHighIntentTotal(coRes.value?.data?.pagination?.total || 0);
      }
      if (leadsRes.status === 'fulfilled') {
        const fetchedLeads = leadsRes.value?.data?.leads || [];
        setOpenPipelineValue(leadsRes.value?.data?.openPipelineValue || 0);
        setAllLeads(fetchedLeads);
        setRecentLeads(fetchedLeads.slice(0, 5));
      }
      if (tasksRes.status === 'fulfilled') {
        setOverdueTasks(tasksRes.value?.data?.tasks || []);
        setOverdueTotal(tasksRes.value?.data?.pagination?.total || 0);
      }
      if (campRes.status === 'fulfilled') {
        setActiveCampaigns(campRes.value?.data?.campaigns || []);
        setActiveCampaignsTotal(campRes.value?.data?.pagination?.total || 0);
      }
      if (allCoRes.status === 'fulfilled') {
        setAllCompanies(allCoRes.value?.data?.companies || []);
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6 mp-overview-animated">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
            Revenue command center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <span className="font-medium text-slate-900">{user?.name}</span> ·{' '}
            {user?.role}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700">
          {health.state === 'ok' && (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          )}
          {health.state === 'error' && (
            <AlertCircle className="h-3.5 w-3.5 text-rose-700 shrink-0" aria-hidden="true" />
          )}
          <span>
            {health.state === 'loading'
              ? 'Checking backend…'
              : `API ${health.state} (${health.db})`}
          </span>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="mp-panel p-4 mp-kpi-card">
          <div className="mp-kpi-inner">
            <p className="text-xs font-medium text-slate-500">Open pipeline value</p>
            <p className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
              {loading ? '—' : formatCurrency(openPipelineValue)}
            </p>
            <Link
              to="/leads"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mp-kpi-link"
            >
              <span>Open leads pipeline</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mp-panel p-4 mp-kpi-card">
          <div className="mp-kpi-inner">
            <p className="text-xs font-medium text-slate-500">High-intent accounts (70+)</p>
            <p className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
              {loading ? '—' : highIntentTotal}
            </p>
            <Link
              to="/companies"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mp-kpi-link"
            >
              <span>Inspect scored accounts</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mp-panel p-4 mp-kpi-card">
          <div className="mp-kpi-inner">
            <p className="text-xs font-medium text-slate-500">Overdue follow-ups</p>
            <p
              className={`mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums ${
                overdueTotal > 0 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {loading ? '—' : overdueTotal}
            </p>
            <Link
              to="/tasks"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mp-kpi-link"
            >
              <span>Review task queue</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mp-panel p-4 mp-kpi-card">
          <div className="mp-kpi-inner">
            <p className="text-xs font-medium text-slate-500">Active campaigns</p>
            <p className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
              {loading ? '—' : activeCampaignsTotal}
            </p>
            <Link
              to="/campaigns"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mp-kpi-link"
            >
              <span>View campaign links</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <OverviewCharts leads={allLeads} companies={allCompanies} loading={loading} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mp-overview-panels">
        <section className="mp-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">High-intent buying accounts</h2>
            <Link to="/companies" className="text-xs font-medium text-blue-700 hover:underline">
              All companies
            </Link>
          </div>

          <div className="divide-y divide-slate-200">
            {loading ? (
              <div className="p-5 space-y-2.5" aria-hidden="true">
                <div className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
                <div className="h-4 w-64 rounded bg-slate-200 animate-pulse" />
              </div>
            ) : highIntentAccounts.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No companies above 70 intent points yet. Activity from NovaERP visits raises scores
                automatically.
              </div>
            ) : (
              highIntentAccounts.map((co) => {
                const tier = getIntentTier(co.intentScore);
                return (
                  <div key={co.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/companies/${co.id}`}
                        className="font-medium text-sm text-slate-900 hover:text-blue-700 truncate block"
                      >
                        {co.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {co.industry} · {co.size}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums ${tier.classes}`}
                    >
                      <Flame className="h-3 w-3" aria-hidden="true" />
                      <span>{co.intentScore}</span>
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="mp-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Overdue follow-up tasks</h2>
            <Link to="/tasks" className="text-xs font-medium text-blue-700 hover:underline">
              All tasks
            </Link>
          </div>

          <div className="divide-y divide-slate-200">
            {loading ? (
              <div className="p-5 space-y-2.5" aria-hidden="true">
                <div className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
                <div className="h-4 w-56 rounded bg-slate-200 animate-pulse" />
              </div>
            ) : overdueTasks.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                Zero overdue tasks. Your follow-up queue is current.
              </div>
            ) : (
              overdueTasks.map((task) => (
                <div key={task.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                    <p className="text-xs text-slate-500">
                      {task.assignedTo?.name || 'Unassigned'}
                      {task.company ? ` · ${task.company.name}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-xs font-medium tabular-nums text-rose-900">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {new Date(task.dueDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="mp-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Latest pipeline deals</h2>
            <Link to="/leads" className="text-xs font-medium text-blue-700 hover:underline">
              View board
            </Link>
          </div>

          <div className="divide-y divide-slate-200">
            {loading ? (
              <div className="p-5 space-y-2.5" aria-hidden="true">
                <div className="h-4 w-56 rounded bg-slate-200 animate-pulse" />
                <div className="h-4 w-44 rounded bg-slate-200 animate-pulse" />
              </div>
            ) : recentLeads.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No deals in pipeline yet. Create a lead from any qualified company.
              </div>
            ) : (
              recentLeads.map((lead) => (
                <div key={lead.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/leads/${lead.id}`}
                      className="text-sm font-medium text-slate-900 hover:text-blue-700 truncate block"
                    >
                      {lead.title}
                    </Link>
                    <p className="text-xs tabular-nums text-slate-500">
                      {lead.company?.name || 'Company'} · {formatCurrency(lead.estimatedValue)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STAGE_BADGE_CLASSES[lead.stage]}`}
                  >
                    {lead.stage}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="mp-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Active campaign attribution</h2>
            <Link to="/campaigns" className="text-xs font-medium text-blue-700 hover:underline">
              All campaigns
            </Link>
          </div>

          <div className="divide-y divide-slate-200">
            {loading ? (
              <div className="p-5 space-y-2.5" aria-hidden="true">
                <div className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
                <div className="h-4 w-60 rounded bg-slate-200 animate-pulse" />
              </div>
            ) : activeCampaigns.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>No active campaigns. Launch a campaign to track NovaERP enquiries.</span>
              </div>
            ) : (
              activeCampaigns.map((camp) => (
                <div key={camp.id} className="px-5 py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={`/campaigns/${camp.id}`}
                      className="font-medium text-sm text-slate-900 hover:text-blue-700 truncate"
                    >
                      {camp.name}
                    </Link>
                    <span className="shrink-0 font-medium tabular-nums text-slate-700">
                      {camp.enquiriesCount} / {camp.goalEnquiries} ({camp.progressPercent}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full ${
                        camp.progressPercent >= 100 ? 'bg-emerald-600' : 'bg-blue-700'
                      }`}
                      style={{ width: `${camp.progressPercent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
