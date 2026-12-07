import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { CAMPAIGN_STATUSES } from '../utils/campaignMeta';
import { Modal } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

const toSlug = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const toDateInput = (value) => {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
};

export function CampaignFormModal({ isOpen, initialCampaign, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [campaignTag, setCampaignTag] = useState('');
  const [tagTouched, setTagTouched] = useState(false);
  const [goalEnquiries, setGoalEnquiries] = useState('10');
  const [targetCompanySize, setTargetCompanySize] = useState('Medium');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialCampaign) {
      setName(initialCampaign.name || '');
      setCampaignTag(initialCampaign.campaignTag || '');
      setTagTouched(true);
      setGoalEnquiries(String(initialCampaign.goalEnquiries || 10));
      setTargetCompanySize(initialCampaign.targetCompanySize || 'Medium');
      setStartDate(toDateInput(initialCampaign.startDate));
      setEndDate(toDateInput(initialCampaign.endDate));
      setStatus(initialCampaign.status || 'active');
    } else {
      const today = new Date();
      const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
      setName('');
      setCampaignTag('');
      setTagTouched(false);
      setGoalEnquiries('10');
      setTargetCompanySize('Medium');
      setStartDate(today.toISOString().slice(0, 10));
      setEndDate(nextMonth.toISOString().slice(0, 10));
      setStatus('active');
    }
    setError('');
  }, [isOpen, initialCampaign]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      name: name.trim(),
      campaignTag: campaignTag.trim().toLowerCase(),
      goalEnquiries: Number(goalEnquiries),
      targetCompanySize,
      startDate,
      endDate,
      status,
    };

    try {
      const res = initialCampaign
        ? await axiosClient.patch(`/campaigns/${initialCampaign.id}`, payload)
        : await axiosClient.post('/campaigns', payload);
      onSaved(res.data.campaign, Boolean(initialCampaign));
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save campaign');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialCampaign ? 'Edit campaign' : 'Create campaign'}
      size="lg"
    >
      <NoticeBanner
        notice={error ? { type: 'error', text: error } : null}
        onDismiss={() => setError('')}
        className="mb-4"
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="camp-name" className="block text-sm font-medium text-slate-700">
            Campaign name
          </label>
          <input
            id="camp-name"
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!tagTouched) setCampaignTag(toSlug(e.target.value));
            }}
            placeholder="Q1 Manufacturing ERP Push"
            className="mp-input mt-1.5"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="camp-tag" className="block text-sm font-medium text-slate-700">
              Campaign tag
            </label>
            <input
              id="camp-tag"
              type="text"
              required
              value={campaignTag}
              onChange={(e) => {
                setCampaignTag(e.target.value);
                setTagTouched(true);
              }}
              placeholder="q1-mfg-erp"
              className="mp-input mt-1.5 font-mono"
            />
          </div>

          <div>
            <label htmlFor="camp-goal" className="block text-sm font-medium text-slate-700">
              Enquiry goal
            </label>
            <input
              id="camp-goal"
              type="number"
              min={1}
              required
              value={goalEnquiries}
              onChange={(e) => setGoalEnquiries(e.target.value)}
              className="mp-input mt-1.5 tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="camp-size" className="block text-sm font-medium text-slate-700">
              Target company size
            </label>
            <select
              id="camp-size"
              value={targetCompanySize}
              onChange={(e) => setTargetCompanySize(e.target.value)}
              className="mp-select mt-1.5 w-full"
            >
              <option value="Small">Small (1–49)</option>
              <option value="Medium">Medium (50–249)</option>
              <option value="Large">Large (250+)</option>
            </select>
          </div>

          <div>
            <label htmlFor="camp-status" className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              id="camp-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mp-select mt-1.5 w-full capitalize"
            >
              {CAMPAIGN_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="camp-start" className="block text-sm font-medium text-slate-700">
              Start date
            </label>
            <input
              id="camp-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mp-input mt-1.5 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="camp-end" className="block text-sm font-medium text-slate-700">
              End date
            </label>
            <input
              id="camp-end"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mp-input mt-1.5 tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="mp-btn-primary">
            {saving ? 'Saving…' : initialCampaign ? 'Save changes' : 'Create campaign'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
