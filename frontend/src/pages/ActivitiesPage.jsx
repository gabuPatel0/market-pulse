import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Activity as ActivityIcon, RefreshCw } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';
import { ACTIVITY_META, ACTIVITY_TYPES } from '../utils/activityMeta';

export function ActivitiesPage() {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');
  const [identifiedOnly, setIdentifiedOnly] = useState(false);
  const [campaignTag, setCampaignTag] = useState('');
  const [debouncedCampaignTag, setDebouncedCampaignTag] = useState('');
  const [dismissedError, setDismissedError] = useState(null);

  useEffect(() => {
    if (campaignTag === debouncedCampaignTag) return undefined;
    const timer = setTimeout(() => {
      setDebouncedCampaignTag(campaignTag);
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [campaignTag, debouncedCampaignTag]);

  const queryParams = useMemo(() => {
    const params = { page, limit: 20 };
    if (typeFilter) params.type = typeFilter;
    if (identifiedOnly) params.identifiedOnly = 'true';
    const trimmed = debouncedCampaignTag.trim();
    if (trimmed) params.campaignTag = trimmed;
    return params;
  }, [page, typeFilter, identifiedOnly, debouncedCampaignTag]);

  const {
    data,
    isLoading: loading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.activities.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/activities', { params: queryParams, signal });
      return {
        activities: res.data.activities || [],
        pagination: res.data.pagination || { total: 0, page: 1, limit: 20, pages: 1 },
      };
    },
    staleTime: CACHE_TIMES.DYNAMIC_MS,
    placeholderData: keepPreviousData,
  });

  const activities = data?.activities || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 20, pages: 1 };
  const error =
    queryError && queryError !== dismissedError
      ? queryError.message || 'Unable to load activity feed'
      : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
            Activity feed
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live visitor events tracked from NovaERP. Anonymous sessions record 0 points until
            matched to a CRM contact email.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="mp-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh feed</span>
        </button>
      </div>

      <NoticeBanner
        notice={error ? { type: 'error', text: error } : null}
        onDismiss={() => setDismissedError(queryError)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by event type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="mp-select py-1.5"
            >
              <option value="">All event types</option>
              {ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACTIVITY_META[t].label}
                </option>
              ))}
            </select>

            <input
              type="text"
              aria-label="Filter by campaign tag"
              value={campaignTag}
              onChange={(e) => setCampaignTag(e.target.value)}
              placeholder="Campaign tag…"
              className="mp-input w-full sm:w-44 py-1.5 font-mono"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={identifiedOnly}
              onChange={(e) => {
                setIdentifiedOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Identified companies only</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">Event</th>
                <th className="mp-th">Company / Visitor</th>
                <th className="mp-th">Contact</th>
                <th className="mp-th">Campaign</th>
                <th className="mp-th text-right">Points</th>
                <th className="mp-th text-right">Occurred</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <TableSkeleton columns={['w-28', 'w-36', 'w-28', 'w-24', 'w-20', 'w-24']} />
              ) : activities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <ActivityIcon className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-900">No activities found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Visit NovaERP pages to generate tracked events or adjust your filters.
                    </p>
                  </td>
                </tr>
              ) : (
                activities.map((item) => {
                  const meta = ACTIVITY_META[item.type] || ACTIVITY_META.homepage_visit;
                  const pts = item.pointsAwarded ?? 0;
                  const pointsLabel =
                    pts > 0 ? `+${pts} pts` : item.company ? 'Same session (+0)' : 'Pending ID (0)';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {item.company ? (
                          <Link
                            to={`/companies/${item.company.id}`}
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {item.company.name}
                          </Link>
                        ) : (
                          <span className="font-mono text-xs text-slate-500">
                            {item.anonymousVisitorId.slice(0, 14)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {item.contact ? item.contact.name : 'Anonymous'}
                      </td>
                      <td className="px-4 py-3">
                        {item.campaignTag ? (
                          <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-xs text-blue-800">
                            {item.campaignTag}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${
                            pts > 0
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                              : 'border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {pointsLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-500">
                        {new Date(item.occurredAt).toLocaleString('en-IN', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          pagination={pagination}
          itemLabel="events"
          loading={loading}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>
    </div>
  );
}
