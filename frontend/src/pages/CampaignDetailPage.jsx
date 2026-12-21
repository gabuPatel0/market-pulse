import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { CampaignFormModal } from '../components/CampaignFormModal';
import { TargetAccountsModal } from '../components/TargetAccountsModal';
import { CAMPAIGN_STATUS_BADGE } from '../utils/campaignMeta';
import { getIntentTier, SIZE_BADGE_CLASSES } from '../utils/companyMeta';
import { STAGE_BADGE_CLASSES } from '../utils/leadMeta';
import { formatCurrency } from '../utils/formatCurrency';

const DEFAULT_STATS = { totalVisits: 0, brochureDownloads: 0, enquiriesCount: 0 };

export function CampaignDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const canManage = ['Admin', 'Marketing Manager'].includes(user?.role);

  const [copied, setCopied] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [accountsModalOpen, setAccountsModalOpen] = useState(false);

  const {
    data,
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: queryKeys.campaigns.detail(id),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get(`/campaigns/${id}`, { signal });
      return {
        campaign: res.data.campaign,
        targetedCompanies: res.data.targetedCompanies || [],
        stats: res.data.stats || DEFAULT_STATS,
        leads: res.data.leads || [],
        demoSiteUrl: res.data.demoSiteUrl || '',
      };
    },
    enabled: Boolean(id),
    staleTime: CACHE_TIMES.CATALOG_MS,
  });

  const campaign = data?.campaign || null;
  const targetedCompanies = data?.targetedCompanies || [];
  const stats = data?.stats || DEFAULT_STATS;
  const leads = data?.leads || [];
  const demoSiteUrl = data?.demoSiteUrl || '';
  const loadError = error?.message || '';

  const handleCopyUrl = async () => {
    if (!demoSiteUrl) return;
    try {
      await navigator.clipboard.writeText(demoSiteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast({ type: 'error', text: 'Clipboard unavailable; copy the URL manually.' });
    }
  };

  const openAccountsModal = () => {
    setAccountsModalOpen(true);
  };

  const handleRemoveCompany = async (companyId) => {
    try {
      await axiosClient.delete(`/campaigns/${id}/accounts/${companyId}`);
      queryClient.setQueryData(queryKeys.campaigns.detail(id), (old) =>
        old
          ? {
              ...old,
              targetedCompanies: old.targetedCompanies.filter((c) => c.id !== companyId),
            }
          : old
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all });
      showToast({ type: 'success', text: 'Removed company from target list.' });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to remove company' });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-hidden="true">
        <div className="h-5 w-32 rounded bg-slate-200 animate-pulse" />
        <div className="h-44 rounded-[10px] bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="mp-panel p-6 max-w-lg">
        <p className="text-sm text-rose-700">{loadError || 'Campaign not found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/campaigns')}
          className="mp-btn-secondary mt-4"
        >
          Back to campaigns
        </button>
      </div>
    );
  }

  const progressPct = Math.min(
    100,
    Math.round((stats.enquiriesCount / (campaign.goalEnquiries || 1)) * 100)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/campaigns"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All campaigns</span>
        </Link>

        {canManage && !campaign.archived && (
          <button type="button" onClick={() => setEditOpen(true)} className="mp-btn-secondary">
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit campaign</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 mp-panel p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
              {campaign.name}
            </h1>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${CAMPAIGN_STATUS_BADGE[campaign.status]}`}
            >
              {campaign.status}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${SIZE_BADGE_CLASSES[campaign.targetCompanySize]}`}
            >
              {campaign.targetCompanySize} target
            </span>
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#f1f4f8] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Shareable demo tracking link</span>
              <span className="font-mono text-slate-500">tag: {campaign.campaignTag}</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                value={demoSiteUrl}
                aria-label="Campaign tracking URL"
                className="mp-input flex-1 py-1.5 font-mono text-xs"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="mp-btn-primary text-xs px-3 py-1.5"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy link'}</span>
                </button>
                <a
                  href={demoSiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open tracked NovaERP link in new tab"
                  className="mp-btn-secondary text-xs px-2.5 py-1.5"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-sm">
            <div>
              <dt className="text-slate-500 text-xs">Attributed visits</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">
                {stats.totalVisits}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">Brochure downloads</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">
                {stats.brochureDownloads}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">Form enquiries</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">
                {stats.enquiriesCount}
              </dd>
            </div>
          </dl>
        </section>

        <section className="mp-panel p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Enquiry goal progress</h2>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
              {stats.enquiriesCount}
            </span>
            <span className="text-sm tabular-nums text-slate-500">
              / {campaign.goalEnquiries} enquiries
            </span>
            <span className="ml-auto text-sm font-semibold tabular-nums text-blue-700">
              {progressPct}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Enquiry goal progress"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full transition-[width] duration-200 ${
                progressPct >= 100 ? 'bg-emerald-600' : 'bg-blue-700'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Window: {new Date(campaign.startDate).toLocaleDateString('en-IN')} –{' '}
            {new Date(campaign.endDate).toLocaleDateString('en-IN')}
          </p>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 mp-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Target accounts</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {targetedCompanies.length} targeted{' '}
                {targetedCompanies.length === 1 ? 'company' : 'companies'}
              </p>
            </div>
            {canManage && !campaign.archived && (
              <button
                type="button"
                onClick={openAccountsModal}
                className="mp-btn-primary text-xs px-3 py-1.5"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add companies</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="mp-th px-6">Company</th>
                  <th className="mp-th px-6">Size</th>
                  <th className="mp-th px-6">Intent Score</th>
                  {canManage && <th className="mp-th px-6 text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {targetedCompanies.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManage ? 4 : 3}
                      className="px-6 py-10 text-center text-sm text-slate-500"
                    >
                      No target companies linked yet.
                    </td>
                  </tr>
                ) : (
                  targetedCompanies.map((co) => {
                    const intent = getIntentTier(co.intentScore);
                    return (
                      <tr key={co.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-3">
                          <Link
                            to={`/companies/${co.id}`}
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {co.name}
                          </Link>
                          <p className="text-xs text-slate-500">{co.industry}</p>
                        </td>
                        <td className="px-6 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${SIZE_BADGE_CLASSES[co.size]}`}
                          >
                            {co.size}
                          </span>
                        </td>
                        <td className="px-6 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums ${intent.classes}`}
                          >
                            {co.intentScore} · {intent.label}
                          </span>
                        </td>
                        {canManage && (
                          <td className="px-6 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveCompany(co.id)}
                              aria-label={`Remove ${co.name} from campaign`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mp-panel p-6 h-fit">
          <h2 className="text-base font-semibold text-slate-900">Attributed leads</h2>
          {leads.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No leads attributed to this campaign yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {leads.map((l) => (
                <li key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/leads/${l.id}`}
                      className="block truncate font-medium text-blue-700 hover:underline"
                    >
                      {l.title}
                    </Link>
                    <span className="text-xs tabular-nums text-slate-500">
                      {formatCurrency(l.estimatedValue)}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${STAGE_BADGE_CLASSES[l.stage]}`}
                  >
                    {l.stage}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <CampaignFormModal
        isOpen={editOpen}
        initialCampaign={campaign}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          queryClient.setQueryData(queryKeys.campaigns.detail(id), (old) =>
            old
              ? {
                  ...old,
                  campaign: updated,
                  demoSiteUrl: updated.demoSiteUrl ?? old.demoSiteUrl,
                }
              : old
          );
          queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
          showToast({ type: 'success', text: `Updated "${updated.name}".` });
        }}
      />

      <TargetAccountsModal
        isOpen={accountsModalOpen}
        campaign={campaign}
        targetedCompanies={targetedCompanies}
        onClose={() => setAccountsModalOpen(false)}
        onUpdated={(nextTargeted, msg) => {
          queryClient.setQueryData(queryKeys.campaigns.detail(id), (old) =>
            old ? { ...old, targetedCompanies: nextTargeted } : old
          );
          queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all });
          showToast({ type: 'success', text: msg });
        }}
        onError={(msg) => showToast({ type: 'error', text: msg })}
      />
    </div>
  );
}
