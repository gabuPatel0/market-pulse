import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { CompanyFormModal } from '../components/CompanyFormModal';
import { ContactFormModal } from '../components/ContactFormModal';
import { NotesTimeline } from '../components/NotesTimeline';
import { CompanyActivityTimeline } from '../components/CompanyActivityTimeline';
import { IntentScoreCard } from '../components/IntentScoreCard';
import { TasksSection } from '../components/TasksSection';
import { ConfirmDialog } from '../components/ui/Modal';
import { SIZE_BADGE_CLASSES } from '../utils/companyMeta';
import { formatCurrency } from '../utils/formatCurrency';
import { STAGE_BADGE_CLASSES, TERMINAL_STAGES } from '../utils/leadMeta';

export function CompanyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const canDeleteContact = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('overview');

  const [editCompanyOpen, setEditCompanyOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingContact, setDeletingContact] = useState(false);

  const detailQuery = useQuery({
    queryKey: queryKeys.companies.detail(id),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get(`/companies/${id}`, { signal });
      return {
        company: res.data.company,
        contacts: res.data.contacts || [],
      };
    },
    enabled: Boolean(id),
    staleTime: CACHE_TIMES.CATALOG_MS,
  });

  const companyLeadsParams = { companyId: id, limit: 50 };
  const leadsQuery = useQuery({
    queryKey: queryKeys.leads.list(companyLeadsParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/leads', { params: companyLeadsParams, signal });
      return res.data.leads || [];
    },
    enabled: Boolean(id),
    staleTime: CACHE_TIMES.CATALOG_MS,
  });

  const company = detailQuery.data?.company || null;
  const contacts = detailQuery.data?.contacts || [];
  const leads = leadsQuery.data || [];
  const loadError = detailQuery.error?.message || '';

  const handleDeleteContact = async () => {
    if (!deleteTarget) return;
    setDeletingContact(true);
    try {
      await axiosClient.delete(`/contacts/${deleteTarget.id}`);
      queryClient.setQueryData(queryKeys.companies.detail(id), (prev) =>
        prev ? { ...prev, contacts: prev.contacts.filter((c) => c.id !== deleteTarget.id) } : prev
      );
      showToast({ type: 'success', text: `Deleted ${deleteTarget.name}.` });
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to delete contact' });
    } finally {
      setDeletingContact(false);
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4" aria-hidden="true">
        <div className="h-5 w-32 rounded bg-slate-200 animate-pulse" />
        <div className="h-44 rounded-[10px] bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="mp-panel p-6 max-w-lg">
        <p className="text-sm text-rose-700">{loadError || 'Company not found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/companies')}
          className="mp-btn-secondary mt-4"
        >
          Back to companies
        </button>
      </div>
    );
  }

  const openLeads = leads.filter((l) => !TERMINAL_STAGES.includes(l.stage));
  const openValue = openLeads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All companies</span>
        </Link>

        {!company.archived && (
          <button
            type="button"
            onClick={() => setEditCompanyOpen(true)}
            className="mp-btn-secondary"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit company</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 mp-panel p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
              {company.name}
            </h1>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                SIZE_BADGE_CLASSES[company.size] || SIZE_BADGE_CLASSES.Small
              }`}
            >
              {company.size}
            </span>
            {company.archived && (
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                Archived
              </span>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <dt className="text-slate-500">Industry</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{company.industry}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Employees</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                {company.employeeCount.toLocaleString('en-IN')}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Location</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {[company.city, company.country].filter(Boolean).join(', ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Website</dt>
              <dd className="mt-0.5 font-medium text-slate-900 break-all">
                {company.website ? (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                  >
                    <span>{company.website}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </dl>
        </section>

        <IntentScoreCard
          company={company}
          openLeadsCount={openLeads.length}
          openValueFormatted={formatCurrency(openValue)}
          onRecalculated={(result) => {
            queryClient.setQueryData(queryKeys.companies.detail(id), (prev) => {
              if (!prev?.company) return prev;
              return {
                ...prev,
                company: {
                  ...prev.company,
                  intentScore: result.intentScore,
                  intentTier: result.tier,
                  scoreBreakdown: result.scoreBreakdown,
                  highIntentNotified: prev.company.highIntentNotified || result.highIntentTriggered,
                },
              };
            });
            showToast({
              type: 'success',
              text: `Intent score recalculated: ${result.intentScore}/100 (${result.tier}).`,
            });
            queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
            queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
          }}
        />
      </div>

      <div
        className="flex border-b border-slate-200 gap-6 text-sm"
        role="tablist"
        aria-label="Company sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`pb-2.5 font-medium border-b-2 transition-colors ${
            activeTab === 'overview'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Contacts, Leads &amp; Notes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'activity'}
          onClick={() => setActiveTab('activity')}
          className={`pb-2.5 font-medium border-b-2 transition-colors ${
            activeTab === 'activity'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Activity Timeline
        </button>
      </div>

      {activeTab === 'activity' ? (
        <CompanyActivityTimeline companyId={company.id} />
      ) : (
        <>
          <section className="mp-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Contacts</h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {contacts.length} linked {contacts.length === 1 ? 'contact' : 'contacts'}
                </p>
              </div>
              {!company.archived && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingContact(null);
                    setContactModalOpen(true);
                  }}
                  className="mp-btn-primary text-xs px-3 py-1.5"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add contact</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className="mp-th px-6">Name</th>
                    <th className="mp-th px-6">Job title</th>
                    <th className="mp-th px-6">Email</th>
                    <th className="mp-th px-6">Phone</th>
                    <th className="mp-th px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {contacts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                        No contacts linked to this company yet.
                      </td>
                    </tr>
                  ) : (
                    contacts.map((ct) => (
                      <tr key={ct.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-3 font-medium text-slate-900">{ct.name}</td>
                        <td className="px-6 py-3 text-slate-600">{ct.jobTitle || '—'}</td>
                        <td className="px-6 py-3 text-slate-700">{ct.email}</td>
                        <td className="px-6 py-3 text-slate-600 tabular-nums">{ct.phone || '—'}</td>
                        <td className="px-6 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingContact(ct);
                                setContactModalOpen(true);
                              }}
                              aria-label={`Edit ${ct.name}`}
                              className="mp-btn-secondary px-2.5 py-1 text-xs"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            {canDeleteContact && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(ct)}
                                aria-label={`Delete ${ct.name}`}
                                className="mp-btn-danger px-2.5 py-1"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <NotesTimeline targetType="company" targetId={company.id} />
            </div>

            <div className="space-y-6 h-fit">
              <section className="mp-panel p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Linked leads</h2>
                  <Link to="/leads" className="text-xs font-medium text-blue-700 hover:underline">
                    View pipeline
                  </Link>
                </div>
                {leads.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No leads created for this company yet.
                  </p>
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
                          className={`shrink-0 inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${STAGE_BADGE_CLASSES[l.stage]}`}
                        >
                          {l.stage}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <TasksSection targetType="company" targetId={company.id} />
            </div>
          </div>
        </>
      )}

      <CompanyFormModal
        isOpen={editCompanyOpen}
        initialCompany={company}
        onClose={() => setEditCompanyOpen(false)}
        onSaved={(updated) => {
          queryClient.setQueryData(queryKeys.companies.detail(id), (prev) =>
            prev ? { ...prev, company: updated } : { company: updated, contacts: [] }
          );
          showToast({ type: 'success', text: `Updated ${updated.name}.` });
          queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
        }}
      />

      <ContactFormModal
        isOpen={contactModalOpen}
        initialContact={editingContact}
        fixedCompany={company}
        onClose={() => setContactModalOpen(false)}
        onSaved={(saved, isEdit) => {
          showToast({
            type: 'success',
            text: isEdit ? `Updated ${saved.name}.` : `Added ${saved.name}.`,
          });
          queryClient.invalidateQueries({ queryKey: queryKeys.companies.detail(id) });
          queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete contact?'}
        description="This permanently removes the contact record from this company. Existing historical activity records stay untouched."
        confirmLabel="Delete contact"
        busy={deletingContact}
        onConfirm={handleDeleteContact}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
