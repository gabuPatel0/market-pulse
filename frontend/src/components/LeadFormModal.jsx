import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency } from '../utils/formatCurrency';
import { PRICE_LIST_INR } from '../utils/leadMeta';
import { Modal } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

export function LeadFormModal({ isOpen, initialLead, onClose, onSaved }) {
  const { user } = useAuth();
  const canAssignOthers = user?.role === 'Admin' || user?.role === 'Sales Manager';

  const [companies, setCompanies] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [assignees, setAssignees] = useState([]);

  const [title, setTitle] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [contactId, setContactId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [valueTouched, setValueTouched] = useState(false);
  const [source, setSource] = useState('Manual');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    setTitle(initialLead?.title || '');
    const initCompany = initialLead?.company?.id || initialLead?.company || '';
    setCompanyId(initCompany);
    setContactId(initialLead?.contact?.id || initialLead?.contact || '');
    setAssignedTo(initialLead?.assignedTo?.id || initialLead?.assignedTo || user?.id || '');
    setEstimatedValue(
      initialLead?.estimatedValue !== undefined ? String(initialLead.estimatedValue) : ''
    );
    setValueTouched(Boolean(initialLead));
    setSource(initialLead?.source || 'Manual');
    setError('');

    axiosClient
      .get('/companies', { params: { limit: 100, sortBy: 'name', order: 'asc' } })
      .then((res) => setCompanies(res.data.companies || []))
      .catch(() => {});

    if (user?.role === 'Admin') {
      axiosClient
        .get('/users', { params: { status: 'active', limit: 100 } })
        .then((res) =>
          setAssignees(
            (res.data.users || []).filter((u) =>
              ['Admin', 'Sales Manager', 'Sales Representative'].includes(u.role)
            )
          )
        )
        .catch(() => {});
    } else if (user?.role === 'Sales Manager') {
      axiosClient
        .get('/teams')
        .then((res) => {
          const myTeam = (res.data.teams || []).find((t) => t.manager?.id === user.id);
          const list = myTeam
            ? [myTeam.manager, ...(myTeam.members || [])].filter(Boolean)
            : [user];
          setAssignees(list);
        })
        .catch(() => {});
    }
  }, [isOpen, initialLead, user]);

  useEffect(() => {
    if (!isOpen || !companyId) {
      setContacts([]);
      return;
    }

    axiosClient
      .get('/contacts', { params: { companyId, limit: 100 } })
      .then((res) => {
        const list = res.data.contacts || [];
        setContacts(list);
        if (contactId && !list.some((c) => c.id === contactId)) {
          setContactId('');
        }
      })
      .catch(() => setContacts([]));

    if (!initialLead && !valueTouched) {
      const selected = companies.find((c) => c.id === companyId);
      if (selected) {
        setEstimatedValue(String(PRICE_LIST_INR[selected.size] ?? PRICE_LIST_INR.Small));
      }
    }
  }, [isOpen, companyId, companies, initialLead, valueTouched, contactId]);

  const selectedCompany = companies.find((c) => c.id === companyId);
  const suggestedValue = selectedCompany ? PRICE_LIST_INR[selectedCompany.size] : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      title: title.trim(),
      contact: contactId || null,
      source: source.trim() || 'Manual',
    };

    if (!initialLead) {
      payload.company = companyId;
    }
    if (canAssignOthers && assignedTo) {
      payload.assignedTo = assignedTo;
    }
    if (valueTouched || estimatedValue !== '') {
      payload.estimatedValue = Number(estimatedValue);
    }

    try {
      const res = initialLead
        ? await axiosClient.patch(`/leads/${initialLead.id}`, payload)
        : await axiosClient.post('/leads', payload);
      onSaved(res.data.lead, Boolean(initialLead));
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save lead');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialLead ? 'Edit lead' : 'Add lead'}
      size="lg"
    >
      <NoticeBanner
        notice={error ? { type: 'error', text: error } : null}
        onDismiss={() => setError('')}
        className="mb-4"
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="lead-title" className="block text-sm font-medium text-slate-700">
            Lead title
          </label>
          <input
            id="lead-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="ERP rollout — FY26 Q1"
            className="mp-input mt-1.5"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lead-company" className="block text-sm font-medium text-slate-700">
              Company
            </label>
            <select
              id="lead-company"
              required
              disabled={Boolean(initialLead)}
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value);
                setValueTouched(false);
              }}
              className="mp-select mt-1.5 w-full"
            >
              <option value="">Select company</option>
              {companies.map((co) => (
                <option key={co.id} value={co.id}>
                  {co.name} ({co.size})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="lead-contact" className="block text-sm font-medium text-slate-700">
              Primary contact
            </label>
            <select
              id="lead-contact"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              disabled={!companyId}
              className="mp-select mt-1.5 w-full"
            >
              <option value="">No contact selected</option>
              {contacts.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.name} ({ct.email})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lead-value" className="block text-sm font-medium text-slate-700">
              Estimated value (₹)
            </label>
            <input
              id="lead-value"
              type="number"
              min={0}
              value={estimatedValue}
              onChange={(e) => {
                setEstimatedValue(e.target.value);
                setValueTouched(true);
              }}
              placeholder="Auto from company size"
              className="mp-input mt-1.5 tabular-nums"
            />
            {suggestedValue && (
              <p className="mt-1 text-xs tabular-nums text-slate-500">
                Suggested ({selectedCompany.size}): {formatCurrency(suggestedValue)}
              </p>
            )}
          </div>

          {canAssignOthers && (
            <div>
              <label htmlFor="lead-owner" className="block text-sm font-medium text-slate-700">
                Assigned owner
              </label>
              <select
                id="lead-owner"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="mp-select mt-1.5 w-full"
              >
                {assignees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="lead-source" className="block text-sm font-medium text-slate-700">
              Source
            </label>
            <input
              id="lead-source"
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="mp-input mt-1.5"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="mp-btn-primary">
            {saving ? 'Saving…' : initialLead ? 'Save changes' : 'Create lead'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
