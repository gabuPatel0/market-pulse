import { useCallback, useEffect, useState } from 'react';
import { Activity as ActivityIcon } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { ACTIVITY_META, ACTIVITY_TYPES } from '../utils/activityMeta';
import { PaginationBar } from './ui/TablePrimitives';

export function CompanyActivityTimeline({ companyId }) {
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchActivities = useCallback(
    async (page = 1) => {
      if (!companyId) return;
      setLoading(true);
      setError('');
      try {
        const params = { page, limit: 15 };
        if (typeFilter) params.type = typeFilter;
        const res = await axiosClient.get(`/companies/${companyId}/activities`, { params });
        setActivities(res.data.activities || []);
        setPagination(res.data.pagination || { total: 0, page: 1, limit: 15, pages: 1 });
      } catch (err) {
        setError(err.message || 'Unable to load activity timeline');
      } finally {
        setLoading(false);
      }
    },
    [companyId, typeFilter]
  );

  useEffect(() => {
    fetchActivities(1);
  }, [fetchActivities]);

  return (
    <section className="mp-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Website activity timeline</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {pagination.total} tracked {pagination.total === 1 ? 'event' : 'events'}
          </p>
        </div>

        <select
          aria-label="Filter activities by type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="mp-select py-1.5"
        >
          <option value="">All event types</option>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {ACTIVITY_META[t].label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="px-6 py-4 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="divide-y divide-slate-200">
        {loading ? (
          <div className="p-6 space-y-3" aria-hidden="true">
            <div className="h-4 w-52 rounded bg-slate-200 animate-pulse" />
            <div className="h-10 w-full rounded bg-slate-200 animate-pulse" />
          </div>
        ) : activities.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ActivityIcon className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-900">No tracked activity yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Visits and demo requests from contacts at this company appear here automatically.
            </p>
          </div>
        ) : (
          activities.map((item) => {
            const meta = ACTIVITY_META[item.type] || ACTIVITY_META.homepage_visit;
            const Icon = meta.icon;
            const pts = item.pointsAwarded ?? 0;
            return (
              <div key={item.id} className="px-6 py-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#f1f4f8] text-slate-600">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 font-medium ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                      {item.contact && (
                        <span className="font-medium text-slate-900">
                          {item.contact.name}
                          {item.contact.jobTitle ? ` · ${item.contact.jobTitle}` : ''}
                        </span>
                      )}
                      {item.campaignTag && (
                        <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] text-blue-800">
                          {item.campaignTag}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {item.pageUrl && <span className="font-mono">{item.pageUrl}</span>}
                      <span className="font-mono text-[11px]">
                        session:{item.sessionId.slice(0, 12)}
                      </span>
                      <span className="tabular-nums">
                        {new Date(item.occurredAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums ${
                    pts > 0
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {pts > 0 ? `+${pts} pts` : 'Same session (+0)'}
                </span>
              </div>
            );
          })
        )}
      </div>

      <PaginationBar
        pagination={pagination}
        itemLabel="events"
        loading={loading}
        onPageChange={(nextPage) => fetchActivities(nextPage)}
      />
    </section>
  );
}
