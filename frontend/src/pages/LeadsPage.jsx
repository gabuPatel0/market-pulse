import { useCallback, useEffect, useRef, useState } from 'react';
import { Columns3, LayoutList, Plus, Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { LeadsBoard } from '../components/LeadsBoard';
import { LeadsTable } from '../components/LeadsTable';
import { LeadFormModal } from '../components/LeadFormModal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { formatCurrency } from '../utils/formatCurrency';
import { LEAD_STAGES, TERMINAL_STAGES } from '../utils/leadMeta';

const adjustStageSummary = (summary, fromStage, toStage, value) => {
  if (fromStage === toStage) return summary;
  const dealValue = Number(value) || 0;
  return summary.map((row) => {
    if (row.stage === fromStage) {
      return {
        ...row,
        count: Math.max(0, (Number(row.count) || 0) - 1),
        value: Math.max(0, (Number(row.value) || 0) - dealValue),
      };
    }
    if (row.stage === toStage) {
      return {
        ...row,
        count: (Number(row.count) || 0) + 1,
        value: (Number(row.value) || 0) + dealValue,
      };
    }
    return row;
  });
};

const adjustOpenPipelineValue = (currentValue, fromStage, toStage, value) => {
  const dealValue = Number(value) || 0;
  const fromOpen = !TERMINAL_STAGES.includes(fromStage);
  const toOpen = !TERMINAL_STAGES.includes(toStage);
  if (fromOpen && !toOpen) return Math.max(0, currentValue - dealValue);
  if (!fromOpen && toOpen) return currentValue + dealValue;
  return currentValue;
};

export function LeadsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCreateOrMove = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);

  const [viewMode, setViewMode] = useState('board');
  const [leads, setLeads] = useState([]);
  const [stageSummary, setStageSummary] = useState([]);
  const [openPipelineValue, setOpenPipelineValue] = useState(0);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, pages: 1 });
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const fetchSeqRef = useRef(0);
  const fetchAbortRef = useRef(null);
  const leadQueuesRef = useRef(new Map());
  const leadStateRef = useRef(new Map());

  const applyStageDelta = useCallback((fromStage, toStage, value) => {
    if (fromStage === toStage) return;
    setStageSummary((prev) => adjustStageSummary(prev, fromStage, toStage, value));
    setOpenPipelineValue((prev) => adjustOpenPipelineValue(prev, fromStage, toStage, value));
  }, []);

  const fetchLeads = useCallback(
    async (page = 1) => {
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
      }
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      const reqSeq = ++fetchSeqRef.current;

      setLoading(true);
      setLoadError('');
      const [sortBy, order] = sortOption.split(':');
      try {
        const params = {
          page: viewMode === 'board' ? 1 : page,
          limit: viewMode === 'board' ? 100 : 15,
          sortBy,
          order,
        };
        if (search.trim()) params.search = search.trim();
        if (stageFilter && viewMode === 'table') params.stage = stageFilter;

        const res = await axiosClient.get('/leads', { params, signal: controller.signal });
        if (controller.signal.aborted || reqSeq !== fetchSeqRef.current) return;

        let nextLeads = res.data.leads || [];
        let nextSummary = res.data.stageSummary || [];
        let nextPipelineValue = res.data.openPipelineValue || 0;

        if (leadStateRef.current.size > 0) {
          nextLeads = nextLeads.map((item) => {
            const pending = leadStateRef.current.get(item.id);
            if (!pending || item.stage === pending.displayedStage) return item;
            const itemValue = Number(pending.estimatedValue ?? item.estimatedValue) || 0;
            nextSummary = adjustStageSummary(
              nextSummary,
              item.stage,
              pending.displayedStage,
              itemValue
            );
            nextPipelineValue = adjustOpenPipelineValue(
              nextPipelineValue,
              item.stage,
              pending.displayedStage,
              itemValue
            );
            return { ...item, stage: pending.displayedStage };
          });
        }

        setLeads(nextLeads);
        setStageSummary(nextSummary);
        setOpenPipelineValue(nextPipelineValue);
        setPagination(res.data.pagination || { total: 0, page: 1, limit: 15, pages: 1 });
      } catch (err) {
        if (controller.signal.aborted || reqSeq !== fetchSeqRef.current) return;
        setLoadError(err.message || 'Unable to load leads');
      } finally {
        if (reqSeq === fetchSeqRef.current) {
          setLoading(false);
          if (fetchAbortRef.current === controller) {
            fetchAbortRef.current = null;
          }
        }
      }
    },
    [viewMode, search, stageFilter, sortOption]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLeads(1);
    }, 200);
    return () => {
      clearTimeout(timer);
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
        fetchAbortRef.current = null;
      }
    };
  }, [fetchLeads]);

  const handleStageMove = (lead, targetStage) => {
    if (!lead || !targetStage) return;

    const entry = leadStateRef.current.get(lead.id);
    const fromStage = entry ? entry.displayedStage : lead.stage;
    if (fromStage === targetStage) return;

    const confirmedStage = entry ? entry.confirmedStage : lead.stage;
    const estimatedValue = Number(entry?.estimatedValue ?? lead.estimatedValue) || 0;
    const seq = (entry?.seq || 0) + 1;
    const pendingCount = (entry?.pendingCount || 0) + 1;

    leadStateRef.current.set(lead.id, {
      confirmedStage,
      displayedStage: targetStage,
      estimatedValue,
      seq,
      pendingCount,
    });

    setLeads((prev) =>
      prev.map((item) => (item.id === lead.id ? { ...item, stage: targetStage } : item))
    );
    applyStageDelta(fromStage, targetStage, estimatedValue);

    const runMutation = async () => {
      try {
        const res = await axiosClient.patch(`/leads/${lead.id}`, { stage: targetStage });
        const updatedLead = res.data?.lead;
        const current = leadStateRef.current.get(lead.id);
        const nextConfirmed = updatedLead?.stage || targetStage;
        const nextValue =
          updatedLead?.estimatedValue !== undefined
            ? Number(updatedLead.estimatedValue) || 0
            : estimatedValue;

        if (current && current.seq === seq) {
          const nextPending = Math.max(0, current.pendingCount - 1);
          if (nextPending === 0) {
            leadStateRef.current.delete(lead.id);
          } else {
            leadStateRef.current.set(lead.id, {
              ...current,
              confirmedStage: nextConfirmed,
              displayedStage: nextConfirmed,
              estimatedValue: nextValue,
              pendingCount: nextPending,
            });
          }

          if (updatedLead) {
            setLeads((prev) => prev.map((item) => (item.id === lead.id ? updatedLead : item)));
            if (updatedLead.stage !== targetStage) {
              applyStageDelta(targetStage, updatedLead.stage, estimatedValue);
            }
          }

          showToast({ type: 'success', text: `Moved "${lead.title}" to ${nextConfirmed}.` });
        } else if (current) {
          leadStateRef.current.set(lead.id, {
            ...current,
            confirmedStage: nextConfirmed,
            estimatedValue: nextValue,
            pendingCount: Math.max(0, current.pendingCount - 1),
          });
        }
      } catch (err) {
        const current = leadStateRef.current.get(lead.id);
        if (current && current.seq === seq) {
          const rollbackStage = current.confirmedStage;
          const rollbackFrom = current.displayedStage;
          const rollbackValue = current.estimatedValue;
          leadStateRef.current.delete(lead.id);

          setLeads((prev) =>
            prev.map((item) => (item.id === lead.id ? { ...item, stage: rollbackStage } : item))
          );
          applyStageDelta(rollbackFrom, rollbackStage, rollbackValue);
          showToast({ type: 'error', text: err.message || 'Unable to update stage' });
        } else if (current) {
          leadStateRef.current.set(lead.id, {
            ...current,
            pendingCount: Math.max(0, current.pendingCount - 1),
          });
        }
      }
    };

    const nextTask = (leadQueuesRef.current.get(lead.id) || Promise.resolve()).then(runMutation);
    leadQueuesRef.current.set(lead.id, nextTask);
    nextTask.finally(() => {
      if (leadQueuesRef.current.get(lead.id) === nextTask) {
        leadQueuesRef.current.delete(lead.id);
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
            Leads pipeline
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Open revenue pipeline:{' '}
            <span className="font-semibold tabular-nums text-slate-900">
              {formatCurrency(openPipelineValue)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
            role="group"
            aria-label="Pipeline view mode"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'board'}
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'board'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Board</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>

          {canCreateOrMove && (
            <button type="button" onClick={() => setModalOpen(true)} className="mp-btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add lead</span>
            </button>
          )}
        </div>
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setLoadError('')}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mp-panel p-3.5">
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search leads"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lead title…"
            className="mp-input pl-9 py-1.5"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'board' && canCreateOrMove && (
            <span className="hidden md:inline text-xs text-slate-500 mr-1">
              Drag cards across columns to change stage
            </span>
          )}
          {viewMode === 'table' && (
            <select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="mp-select py-1.5"
            >
              <option value="">All stages</option>
              {LEAD_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Sort leads"
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value)}
            className="mp-select py-1.5"
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="estimatedValue:desc">Value (High to Low)</option>
            <option value="estimatedValue:asc">Value (Low to High)</option>
            <option value="updatedAt:desc">Recently updated</option>
          </select>
        </div>
      </div>

      {viewMode === 'board' ? (
        <LeadsBoard
          leads={leads}
          stageSummary={stageSummary}
          loading={loading}
          canCreateOrMove={canCreateOrMove}
          userRole={user?.role || ''}
          onMoveStage={handleStageMove}
        />
      ) : (
        <LeadsTable
          leads={leads}
          pagination={pagination}
          loading={loading}
          onPageChange={(nextPage) => fetchLeads(nextPage)}
        />
      )}

      <LeadFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(lead) => {
          showToast({ type: 'success', text: `Created lead "${lead.title}".` });
          fetchLeads(1);
        }}
      />
    </div>
  );
}
