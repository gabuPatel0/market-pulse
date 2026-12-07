import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Mail, MessageSquarePlus, PhoneCall, StickyNote, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { ConfirmDialog } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

const NOTE_TYPES = [
  { value: 'note', label: 'Note', icon: StickyNote },
  { value: 'call', label: 'Call', icon: PhoneCall },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'meeting', label: 'Meeting', icon: Calendar },
];

const TYPE_META = Object.fromEntries(NOTE_TYPES.map((t) => [t.value, t]));

export function NotesTimeline({ targetType, targetId, initialNotes = null }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState(initialNotes || []);
  const [loading, setLoading] = useState(initialNotes === null);
  const [filterType, setFilterType] = useState('');
  const [type, setType] = useState('note');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchNotes = useCallback(async () => {
    if (!targetId) return;
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (targetType === 'lead') params.leadId = targetId;
      if (targetType === 'company') params.companyId = targetId;
      if (targetType === 'contact') params.contactId = targetId;
      if (filterType) params.type = filterType;

      const res = await axiosClient.get('/notes', { params });
      setNotes(res.data.notes || []);
    } catch (err) {
      setError(err.message || 'Unable to load notes');
    } finally {
      setLoading(false);
    }
  }, [targetType, targetId, filterType]);

  useEffect(() => {
    if (initialNotes !== null && !filterType) {
      setNotes(initialNotes);
      setLoading(false);
      return;
    }
    fetchNotes();
  }, [fetchNotes, initialNotes, filterType]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError('');
    setSubmitting(true);

    const payload = { type, text: text.trim(), [targetType]: targetId };

    try {
      const res = await axiosClient.post('/notes', payload);
      setNotes((prev) => [res.data.note, ...prev]);
      setText('');
    } catch (err) {
      setError(err.message || 'Unable to log entry');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDeleteNote = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await axiosClient.delete(`/notes/${deleteTarget.id}`);
      setNotes((prev) => prev.filter((n) => n.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message || 'Unable to delete entry');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="mp-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <h2 className="text-base font-semibold text-slate-900">Notes &amp; outreach</h2>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter note types">
          <button
            type="button"
            aria-pressed={filterType === ''}
            onClick={() => setFilterType('')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              filterType === ''
                ? 'bg-blue-700 text-white'
                : 'bg-[#f1f4f8] text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            All
          </button>
          {NOTE_TYPES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filterType === item.value}
              onClick={() => setFilterType(item.value)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                filterType === item.value
                  ? 'bg-blue-700 text-white'
                  : 'bg-[#f1f4f8] text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="border-b border-slate-200 p-6 space-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Entry channel">
          {NOTE_TYPES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={type === item.value}
                onClick={() => setType(item.value)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  type === item.value
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <NoticeBanner
          notice={error ? { type: 'error', text: error } : null}
          onDismiss={() => setError('')}
        />

        <div>
          <label htmlFor="note-entry-text" className="sr-only">
            Note details
          </label>
          <textarea
            id="note-entry-text"
            rows={2}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Record a ${type} summary and agreed next step…`}
            className="mp-input"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="mp-btn-primary text-xs px-3.5 py-1.5"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{submitting ? 'Logging…' : 'Log entry'}</span>
          </button>
        </div>
      </form>

      <div className="divide-y divide-slate-200">
        {loading ? (
          <div className="p-6 space-y-3" aria-hidden="true">
            <div className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
            <div className="h-12 w-full rounded bg-slate-200 animate-pulse" />
          </div>
        ) : notes.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No timeline entries yet. Log a note, call, email, or meeting above.
          </div>
        ) : (
          notes.map((entry) => {
            const meta = TYPE_META[entry.type] || TYPE_META.note;
            const Icon = meta.icon;
            const canDelete =
              user?.role === 'Admin' ||
              (entry.author && String(entry.author.id || entry.author) === String(user?.id));

            return (
              <div key={entry.id} className="px-6 py-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#f1f4f8] text-slate-600">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-slate-900">
                        {entry.author?.name || 'Team member'}
                      </span>
                      <span className="rounded border border-slate-200 bg-[#f1f4f8] px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {meta.label}
                      </span>
                      {targetType === 'company' && entry.lead && (
                        <Link
                          to={`/leads/${entry.lead.id}`}
                          className="text-blue-700 hover:underline font-medium"
                        >
                          {entry.lead.title}
                        </Link>
                      )}
                      <span className="text-slate-500 tabular-nums">
                        {new Date(entry.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 whitespace-pre-line max-w-[70ch]">
                      {entry.text}
                    </p>
                  </div>
                </div>

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label={`Delete ${meta.label.toLowerCase()} entry`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete timeline entry?"
        description="This removes the logged note from the account timeline permanently."
        confirmLabel="Delete entry"
        busy={deleting}
        onConfirm={confirmDeleteNote}
        onClose={() => setDeleteTarget(null)}
      />
    </section>
  );
}
