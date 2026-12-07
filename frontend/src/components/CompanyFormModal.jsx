import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { deriveSizePreview, SIZE_BADGE_CLASSES } from '../utils/companyMeta';
import { Modal } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

export function CompanyFormModal({ isOpen, initialCompany, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [employeeCount, setEmployeeCount] = useState('');
  const [website, setWebsite] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setName(initialCompany?.name || '');
    setIndustry(initialCompany?.industry || '');
    setEmployeeCount(initialCompany?.employeeCount ? String(initialCompany.employeeCount) : '');
    setWebsite(initialCompany?.website || '');
    setCity(initialCompany?.city || '');
    setCountry(initialCompany?.country || '');
    setError('');
  }, [isOpen, initialCompany]);

  const derivedSize = deriveSizePreview(employeeCount);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      name: name.trim(),
      industry: industry.trim(),
      employeeCount: Number(employeeCount),
      website: website.trim(),
      city: city.trim(),
      country: country.trim(),
    };

    try {
      const res = initialCompany
        ? await axiosClient.patch(`/companies/${initialCompany.id}`, payload)
        : await axiosClient.post('/companies', payload);
      onSaved(res.data.company, Boolean(initialCompany));
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save company');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialCompany ? 'Edit company' : 'Add company'}
      size="lg"
    >
      <NoticeBanner
        notice={error ? { type: 'error', text: error } : null}
        onDismiss={() => setError('')}
        className="mb-4"
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="co-name" className="block text-sm font-medium text-slate-700">
              Company name
            </label>
            <input
              id="co-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Tech Pvt Ltd"
              className="mp-input mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="co-industry" className="block text-sm font-medium text-slate-700">
              Industry
            </label>
            <input
              id="co-industry"
              type="text"
              required
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Discrete Manufacturing"
              className="mp-input mt-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="co-employees" className="block text-sm font-medium text-slate-700">
              Employee count
            </label>
            <input
              id="co-employees"
              type="number"
              min={1}
              required
              value={employeeCount}
              onChange={(e) => setEmployeeCount(e.target.value)}
              placeholder="120"
              className="mp-input mt-1.5 tabular-nums"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">Derived size (auto)</span>
            <div className="mt-1.5 flex h-[38px] items-center justify-between rounded-lg border border-slate-200 bg-[#f1f4f8] px-3">
              {derivedSize ? (
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${SIZE_BADGE_CLASSES[derivedSize]}`}
                >
                  {derivedSize}
                </span>
              ) : (
                <span className="text-xs text-slate-500">Enter headcount</span>
              )}
              <span className="text-xs tabular-nums text-slate-500">1–49 / 50–249 / 250+</span>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="co-website" className="block text-sm font-medium text-slate-700">
            Website URL
          </label>
          <input
            id="co-website"
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://acme.in"
            className="mp-input mt-1.5"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="co-city" className="block text-sm font-medium text-slate-700">
              City
            </label>
            <input
              id="co-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Bengaluru"
              className="mp-input mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="co-country" className="block text-sm font-medium text-slate-700">
              Country
            </label>
            <input
              id="co-country"
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="India"
              className="mp-input mt-1.5"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="mp-btn-primary">
            {saving ? 'Saving…' : initialCompany ? 'Save changes' : 'Create company'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
