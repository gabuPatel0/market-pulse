import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { LeadFormModal } from '../components/LeadFormModal';
import { NotesTimeline } from '../components/NotesTimeline';
import { TasksSection } from '../components/TasksSection';
import { ConfirmDialog } from '../components/ui/Modal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { formatCurrency } from '../utils/formatCurrency';
import { LEAD_STAGES, STAGE_BADGE_CLASSES, TERMINAL_STAGES } from '../utils/leadMeta';

export function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);
  const canDelete = ['Admin', 'Sales Manager'].includes(user?.role);

  const [lead, setLead] = useState(null);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [notice, setNotice] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchLeadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get(`/leads/${id}`);
      setLead(res.data.lead);
      setNotes(res.data.notes || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to load lead' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLeadDetail();
  }, [fetchLeadDetail]);

  const handleStageChange = async (nextStage) => {
    if (!lead || nextStage === lead.stage) return;
    setNotice(null);
    setUpdatingStage(true);
    try {
      const res = await axiosClient.patch(`/leads/${lead.id}`, { stage: nextStage });
      setLead(res.data.lead);
      setNotice({ type: 'success', text: `Stage updated to ${nextStage}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to update stage' });
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleDelete = async () => {
    if (!lead) return;
    setNotice(null);
    setDeleting(true);
    try {
      await axiosClient.delete(`/leads/${lead.id}`);
      navigate('/leads', { replace: true });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to delete lead' });
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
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

  if (!lead) {
    return (
      <div className="mp-panel p-6 max-w-lg">
        <p className="text-sm text-rose-700">{notice?.text || 'Lead not found.'}</p>
        <button type="button" onClick={() => navigate('/leads')} className="mp-btn-secondary mt-4">
          Back to leads
        </button>
      </div>
    );
  }

  const isLockedTerminal = TERMINAL_STAGES.includes(lead.stage) && user?.role !== 'Admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All leads</span>
        </Link>

        <div className="flex items-center gap-2">
          {canEdit && (
            <button type="button" onClick={() => setEditOpen(true)} className="mp-btn-secondary">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit lead</span>
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="mp-btn-danger py-2 px-3.5 text-sm"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete lead</span>
            </button>
          )}
        </div>
      </div>

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <section className="mp-panel p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
                {lead.title}
              </h1>
              <span
                className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium ${STAGE_BADGE_CLASSES[lead.stage]}`}
              >
                {lead.stage}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">Source: {lead.source}</p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">Estimated value</p>
            <p className="text-2xl font-bold tracking-[-0.02em] tabular-nums text-slate-900">
              {formatCurrency(lead.estimatedValue)}
            </p>
            <p className="text-xs text-slate-500">
              {lead.valueManuallyAdjusted ? 'Custom override' : 'Auto from company size'}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 pt-4 text-sm">
          <div>
            <dt className="text-slate-500">Company</dt>
            <dd className="mt-0.5 font-medium">
              {lead.company ? (
                <Link
                  to={`/companies/${lead.company.id}`}
                  className="text-blue-700 hover:underline"
                >
                  {lead.company.name}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Primary contact</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {lead.contact ? `${lead.contact.name} (${lead.contact.email})` : 'Unassigned'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Assigned owner</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{lead.assignedTo?.name || '—'}</dd>
          </div>
        </dl>

        <div className="border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
              Pipeline stage
            </span>
            {isLockedTerminal && (
              <span className="text-xs text-slate-500">
                Terminal stage locked (Admin can reopen)
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pipeline stage selector">
            {LEAD_STAGES.map((stage) => {
              const isCurrent = lead.stage === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  aria-pressed={isCurrent}
                  disabled={!canEdit || updatingStage || isLockedTerminal || isCurrent}
                  onClick={() => handleStageChange(stage)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isCurrent
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                  {stage}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NotesTimeline targetType="lead" targetId={lead.id} initialNotes={notes} />
        </div>

        <div className="space-y-6 h-fit">
          <section className="mp-panel p-6">
            <h2 className="text-base font-semibold text-slate-900">Stage history</h2>
            <ol className="mt-4 space-y-3 text-xs">
              {(lead.stageHistory || [])
                .slice()
                .reverse()
                .map((entry, idx) => (
                  <li
                    key={`${entry.stage}-${idx}`}
                    className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                  >
                    <div>
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 font-medium ${STAGE_BADGE_CLASSES[entry.stage]}`}
                      >
                        {entry.stage}
                      </span>
                      <p className="mt-1 text-slate-600">by {entry.changedBy?.name || 'System'}</p>
                    </div>
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {new Date(entry.changedAt).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </li>
                ))}
            </ol>
          </section>
          <TasksSection targetType="lead" targetId={lead.id} />
        </div>
      </div>

      <LeadFormModal
        isOpen={editOpen}
        initialLead={lead}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setLead(updated);
          setNotice({ type: 'success', text: `Updated "${updated.title}".` });
        }}
      />

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title={`Delete "${lead.title}"?`}
        description="Deleting this lead removes it from the revenue pipeline and clears its open value from pipeline totals."
        confirmLabel="Delete lead"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
