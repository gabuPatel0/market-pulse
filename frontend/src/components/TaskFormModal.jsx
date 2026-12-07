import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { Modal } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

const toLocalDatetimeInput = (dateVal) => {
  if (!dateVal) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    const offset = tomorrow.getTimezoneOffset() * 60000;
    return new Date(tomorrow.getTime() - offset).toISOString().slice(0, 16);
  }
  const d = new Date(dateVal);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
};

export function TaskFormModal({
  isOpen,
  initialTask,
  fixedCompanyId,
  fixedLeadId,
  onClose,
  onSaved,
}) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState('pending');

  const [assignees, setAssignees] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [leads, setLeads] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    setTitle(initialTask?.title || '');
    setAssignedTo(initialTask?.assignedTo?.id || initialTask?.assignedTo || user?.id || '');
    setCompanyId(fixedCompanyId || initialTask?.company?.id || initialTask?.company || '');
    setLeadId(fixedLeadId || initialTask?.lead?.id || initialTask?.lead || '');
    setDueDate(toLocalDatetimeInput(initialTask?.dueDate));
    setStatus(initialTask?.status || 'pending');
    setError('');

    if (user?.role === 'Admin') {
      axiosClient
        .get('/users', { params: { status: 'active', limit: 100 } })
        .then((res) => setAssignees(res.data.users || []))
        .catch(() => setAssignees([user]));
    } else if (user?.role === 'Sales Manager') {
      axiosClient
        .get('/teams')
        .then((res) => {
          const team = (res.data.teams || []).find((t) => t.manager?.id === user.id);
          setAssignees(team ? [team.manager, ...(team.members || [])].filter(Boolean) : [user]);
        })
        .catch(() => setAssignees([user]));
    } else if (user) {
      setAssignees([user]);
    }

    if (!fixedCompanyId && !fixedLeadId) {
      axiosClient
        .get('/companies', { params: { limit: 100, sortBy: 'name', order: 'asc' } })
        .then((res) => setCompanies(res.data.companies || []))
        .catch(() => {});
      axiosClient
        .get('/leads', { params: { limit: 100 } })
        .then((res) => setLeads(res.data.leads || []))
        .catch(() => {});
    }
  }, [isOpen, initialTask, fixedCompanyId, fixedLeadId, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      title: title.trim(),
      assignedTo,
      dueDate: new Date(dueDate).toISOString(),
      status,
    };

    if (!initialTask) {
      if (companyId) payload.company = companyId;
      if (leadId) payload.lead = leadId;
    }

    try {
      const res = initialTask
        ? await axiosClient.patch(`/tasks/${initialTask.id}`, payload)
        : await axiosClient.post('/tasks', payload);
      onSaved(res.data.task, Boolean(initialTask));
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialTask ? 'Edit task' : 'Create task'}
      size="md"
    >
      <NoticeBanner
        notice={error ? { type: 'error', text: error } : null}
        onDismiss={() => setError('')}
        className="mb-4"
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title" className="block text-sm font-medium text-slate-700">
            Task title
          </label>
          <input
            id="task-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Send INR pricing proposal"
            className="mp-input mt-1.5"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-assignee" className="block text-sm font-medium text-slate-700">
              Assign to
            </label>
            <select
              id="task-assignee"
              required
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="mp-select mt-1.5 w-full"
            >
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-status" className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mp-select mt-1.5 w-full"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="task-due" className="block text-sm font-medium text-slate-700">
            Due date &amp; time
          </label>
          <input
            id="task-due"
            type="datetime-local"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="mp-input mt-1.5 tabular-nums"
          />
        </div>

        {!initialTask && !fixedCompanyId && !fixedLeadId && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-co" className="block text-sm font-medium text-slate-700">
                Company (optional)
              </label>
              <select
                id="task-co"
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="mp-select mt-1.5 w-full"
              >
                <option value="">None</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-lead" className="block text-sm font-medium text-slate-700">
                Lead (optional)
              </label>
              <select
                id="task-lead"
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                className="mp-select mt-1.5 w-full"
              >
                <option value="">None</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="mp-btn-primary">
            {saving ? 'Saving…' : initialTask ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
