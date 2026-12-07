import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { Modal } from './ui/Modal';

export function TargetAccountsModal({
  isOpen,
  campaign,
  targetedCompanies,
  onClose,
  onUpdated,
  onError,
}) {
  const [availableCompanies, setAvailableCompanies] = useState([]);
  const [sizeFilterModal, setSizeFilterModal] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [savingAccounts, setSavingAccounts] = useState(false);

  useEffect(() => {
    if (!isOpen || !campaign) return undefined;
    let active = true;
    setSelectedIds([]);
    setSizeFilterModal(campaign.targetCompanySize || '');
    axiosClient
      .get('/companies', { params: { limit: 100, sortBy: 'name', order: 'asc' } })
      .then((res) => {
        if (active) setAvailableCompanies(res.data.companies || []);
      })
      .catch(() => {
        if (active) setAvailableCompanies([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, campaign]);

  const targetedSet = new Set(targetedCompanies.map((c) => c.id));
  const filteredCandidates = availableCompanies.filter(
    (c) => !targetedSet.has(c.id) && (!sizeFilterModal || c.size === sizeFilterModal)
  );

  const handleAddSelected = async () => {
    if (!selectedIds.length || !campaign) return;
    setSavingAccounts(true);
    try {
      const res = await axiosClient.post(`/campaigns/${campaign.id}/accounts`, {
        companyIds: selectedIds,
      });
      onUpdated(res.data.targetedCompanies || [], `Added ${res.data.addedCount} target companies.`);
      onClose();
    } catch (err) {
      onError(err.message || 'Unable to add target accounts');
    } finally {
      setSavingAccounts(false);
    }
  };

  const handleAddAllMatching = async () => {
    if (!campaign) return;
    setSavingAccounts(true);
    try {
      const res = await axiosClient.post(`/campaigns/${campaign.id}/accounts`, {
        addAllMatchingSize: true,
      });
      onUpdated(
        res.data.targetedCompanies || [],
        `Added ${res.data.addedCount} ${campaign.targetCompanySize} companies.`
      );
      onClose();
    } catch (err) {
      onError(err.message || 'Unable to add matching companies');
    } finally {
      setSavingAccounts(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add target companies" size="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Filter candidates by size"
            value={sizeFilterModal}
            onChange={(e) => setSizeFilterModal(e.target.value)}
            className="mp-select py-1.5"
          >
            <option value="">All sizes</option>
            <option value="Small">Small</option>
            <option value="Medium">Medium</option>
            <option value="Large">Large</option>
          </select>

          <button
            type="button"
            disabled={savingAccounts || !campaign}
            onClick={handleAddAllMatching}
            className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-55"
          >
            Add all matching {campaign?.targetCompanySize}
          </button>
        </div>

        <div className="max-h-60 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 divide-y divide-slate-100">
          {filteredCandidates.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">
              No remaining unlinked companies match this size filter.
            </p>
          ) : (
            filteredCandidates.map((co) => (
              <label
                key={co.id}
                className="flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(co.id)}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(co.id) ? prev.filter((x) => x !== co.id) : [...prev, co.id]
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  <span className="text-slate-900">{co.name}</span>
                </span>
                <span className="text-xs tabular-nums text-slate-500">
                  {co.size} · {co.intentScore} pts
                </span>
              </label>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="mp-btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            disabled={savingAccounts || !selectedIds.length}
            onClick={handleAddSelected}
            className="mp-btn-primary tabular-nums"
          >
            {savingAccounts ? 'Adding…' : `Add selected (${selectedIds.length})`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
