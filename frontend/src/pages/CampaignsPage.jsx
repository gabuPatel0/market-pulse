import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Archive, Megaphone, Pencil, Plus, Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { CampaignFormModal } from '../components/CampaignFormModal';
import { ConfirmDialog } from '../components/ui/Modal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';
import { CAMPAIGN_STATUSES, CAMPAIGN_STATUS_BADGE } from '../utils/campaignMeta';
import { SIZE_BADGE_CLASSES } from '../utils/companyMeta';

export function CampaignsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const canManage = ['Admin', 'Marketing Manager'].includes(user?.role);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [dismissedError, setDismissedError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (search === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const queryParams = useMemo(() => {
    const params = { page, limit: 15 };
    const trimmed = debouncedSearch.trim();
    if (trimmed) params.search = trimmed;
    if (statusFilter) params.status = statusFilter;
    if (sizeFilter) params.targetCompanySize = sizeFilter;
    return params;
  }, [page, debouncedSearch, statusFilter, sizeFilter]);

  const {
    data,
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: queryKeys.campaigns.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/campaigns', { params: queryParams, signal });
      return {
        campaigns: res.data.campaigns || [],
        pagination: res.data.pagination || { total: 0, page: 1, limit: 15, pages: 1 },
      };
    },
    staleTime: CACHE_TIMES.CATALOG_MS,
    placeholderData: keepPreviousData,
  });

  const campaigns = data?.campaigns || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 15, pages: 1 };
  const loadError =
    error && error !== dismissedError ? error.message || 'Unable to load campaigns' : '';

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await axiosClient.delete(`/campaigns/${archiveTarget.id}`);
      showToast({ type: 'success', text: `Archived "${archiveTarget.name}".` });
      setArchiveTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to archive campaign' });
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">Campaigns</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage targeted account campaigns, tracking tags, and enquiry goals.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditingCampaign(null);
              setModalOpen(true);
            }}
            className="mp-btn-primary self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add campaign</span>
          </button>
        )}
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setDismissedError(error)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search campaigns"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or tag…"
              className="mp-input pl-9 py-1.5"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="mp-select py-1.5 capitalize"
            >
              <option value="">All statuses</option>
              {CAMPAIGN_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by target company size"
              value={sizeFilter}
              onChange={(e) => {
                setSizeFilter(e.target.value);
                setPage(1);
              }}
              className="mp-select py-1.5"
            >
              <option value="">All company sizes</option>
              <option value="Small">Small</option>
              <option value="Medium">Medium</option>
              <option value="Large">Large</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">Campaign</th>
                <th className="mp-th">Target Size</th>
                <th className="mp-th">Window</th>
                <th className="mp-th">Enquiry Progress</th>
                <th className="mp-th">Status</th>
                {canManage && <th className="mp-th text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <TableSkeleton
                  rows={3}
                  columns={
                    canManage
                      ? ['w-44', 'w-28', 'w-32', 'w-36', 'w-20', 'w-32']
                      : ['w-44', 'w-28', 'w-32', 'w-36', 'w-20']
                  }
                />
              ) : campaigns.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 6 : 5} className="px-4 py-12 text-center">
                    <Megaphone className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-900">No campaigns found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Create a campaign to generate a tracking URL and monitor enquiry goals.
                    </p>
                  </td>
                </tr>
              ) : (
                campaigns.map((camp) => (
                  <tr key={camp.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        to={`/campaigns/${camp.id}`}
                        className="font-medium text-blue-700 hover:underline"
                      >
                        {camp.name}
                      </Link>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{camp.campaignTag}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${SIZE_BADGE_CLASSES[camp.targetCompanySize]}`}
                      >
                        {camp.targetCompanySize}
                      </span>
                      <span className="ml-2 text-xs text-slate-500 tabular-nums">
                        {camp.targetedCompaniesCount} accounts
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                      {new Date(camp.startDate).toLocaleDateString('en-IN')} –{' '}
                      {new Date(camp.endDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-3 w-48">
                      <div className="flex items-center justify-between text-xs tabular-nums text-slate-700 mb-1">
                        <span>
                          {camp.enquiriesCount} / {camp.goalEnquiries}
                        </span>
                        <span>{camp.progressPercent}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${
                            camp.progressPercent >= 100 ? 'bg-emerald-600' : 'bg-blue-700'
                          }`}
                          style={{ width: `${camp.progressPercent}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${CAMPAIGN_STATUS_BADGE[camp.status]}`}
                      >
                        {camp.status}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCampaign(camp);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${camp.name}`}
                            className="mp-btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(camp)}
                            aria-label={`Archive ${camp.name}`}
                            className="mp-btn-danger"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Archive</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          pagination={pagination}
          itemLabel="campaigns"
          loading={loading}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>

      <CampaignFormModal
        isOpen={modalOpen}
        initialCampaign={editingCampaign}
        onClose={() => setModalOpen(false)}
        onSaved={(saved, isEdit) => {
          showToast({
            type: 'success',
            text: isEdit ? `Updated "${saved.name}".` : `Created "${saved.name}".`,
          });
          queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        title={archiveTarget ? `Archive "${archiveTarget.name}"?` : 'Archive campaign?'}
        description="The campaign will be hidden from active lists while preserving attributed activities and leads."
        confirmLabel="Archive campaign"
        busy={archiving}
        onConfirm={handleArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </div>
  );
}
