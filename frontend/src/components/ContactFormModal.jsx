import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { Modal } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

export function ContactFormModal({
  isOpen,
  initialContact,
  fixedCompany,
  companies = [],
  onClose,
  onSaved,
}) {
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const initialCoId =
      fixedCompany?.id ||
      (typeof initialContact?.company === 'object'
        ? initialContact?.company?.id
        : initialContact?.company) ||
      companies[0]?.id ||
      '';
    setCompany(initialCoId);
    setName(initialContact?.name || '');
    setEmail(initialContact?.email || '');
    setPhone(initialContact?.phone || '');
    setJobTitle(initialContact?.jobTitle || '');
    setError('');
  }, [isOpen, initialContact, fixedCompany, companies]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      company,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      jobTitle: jobTitle.trim(),
    };

    try {
      const res = initialContact
        ? await axiosClient.patch(`/contacts/${initialContact.id}`, payload)
        : await axiosClient.post('/contacts', payload);
      onSaved(res.data.contact, Boolean(initialContact));
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save contact');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialContact ? 'Edit contact' : 'Add contact'}
      size="md"
    >
      <NoticeBanner
        notice={error ? { type: 'error', text: error } : null}
        onDismiss={() => setError('')}
        className="mb-4"
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        {!fixedCompany && (
          <div>
            <label htmlFor="ct-company" className="block text-sm font-medium text-slate-700">
              Company
            </label>
            <select
              id="ct-company"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="mp-select mt-1.5 w-full"
            >
              <option value="">Select company</option>
              {companies.map((co) => (
                <option key={co.id} value={co.id}>
                  {co.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="ct-name" className="block text-sm font-medium text-slate-700">
            Full name
          </label>
          <input
            id="ct-name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Priya Nair"
            className="mp-input mt-1.5"
          />
        </div>

        <div>
          <label htmlFor="ct-email" className="block text-sm font-medium text-slate-700">
            Work email
          </label>
          <input
            id="ct-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="priya@acme.in"
            className="mp-input mt-1.5"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ct-title" className="block text-sm font-medium text-slate-700">
              Job title
            </label>
            <input
              id="ct-title"
              type="text"
              autoComplete="organization-title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="VP Operations"
              className="mp-input mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="ct-phone" className="block text-sm font-medium text-slate-700">
              Phone
            </label>
            <input
              id="ct-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mp-input mt-1.5 tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="mp-btn-primary">
            {saving ? 'Saving…' : initialContact ? 'Save changes' : 'Create contact'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
