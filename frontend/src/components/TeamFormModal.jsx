import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { Modal } from './ui/Modal';
import { NoticeBanner } from './ui/NoticeBanner';

export function TeamFormModal({ isOpen, editingTeam, managers, reps, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [managerId, setManagerId] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTeam) {
      setName(editingTeam.name);
      setManagerId(editingTeam.manager?.id || '');
      setMemberIds((editingTeam.members || []).map((m) => m.id));
    } else {
      setName('');
      setManagerId(managers[0]?.id || '');
      setMemberIds([]);
    }
    setFormError('');
  }, [isOpen, editingTeam, managers]);

  const toggleMember = (id) => {
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      const trimmedName = name.trim();
      if (editingTeam) {
        await axiosClient.patch(`/teams/${editingTeam.id}`, {
          name: trimmedName,
          managerId,
          memberIds,
        });
        onSaved(`Team "${trimmedName}" updated.`);
      } else {
        await axiosClient.post('/teams', {
          name: trimmedName,
          managerId,
          memberIds,
        });
        onSaved(`Team "${trimmedName}" created.`);
      }
      onClose();
    } catch (err) {
      setFormError(err.message || 'Unable to save team');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingTeam ? 'Edit team' : 'Create team'}
      size="lg"
    >
      <NoticeBanner
        notice={formError ? { type: 'error', text: formError } : null}
        onDismiss={() => setFormError('')}
        className="mb-4"
      />

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label htmlFor="team-name" className="block text-sm font-medium text-slate-700">
            Team name
          </label>
          <input
            id="team-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enterprise West"
            className="mp-input mt-1.5"
          />
        </div>

        <div>
          <label htmlFor="team-manager" className="block text-sm font-medium text-slate-700">
            Sales Manager
          </label>
          <select
            id="team-manager"
            required
            value={managerId}
            onChange={(e) => setManagerId(e.target.value)}
            className="mp-select mt-1.5 w-full"
          >
            <option value="">Select a Sales Manager</option>
            {managers.map((mgr) => (
              <option key={mgr.id} value={mgr.id}>
                {mgr.name} ({mgr.email})
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700">Sales Representatives</span>
          <div className="mt-1.5 max-h-48 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 divide-y divide-slate-100">
            {reps.length === 0 ? (
              <p className="p-3 text-xs text-slate-500">No active Sales Representatives found.</p>
            ) : (
              reps.map((rep) => (
                <label
                  key={rep.id}
                  className="flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={memberIds.includes(rep.id)}
                      onChange={() => toggleMember(rep.id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                    />
                    <span className="text-slate-900">{rep.name}</span>
                  </span>
                  <span className="text-xs text-slate-500">{rep.email}</span>
                </label>
              ))
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="mp-btn-primary">
            {saving ? 'Saving…' : editingTeam ? 'Save changes' : 'Create team'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
