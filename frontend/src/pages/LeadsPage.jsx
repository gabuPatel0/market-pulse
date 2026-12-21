import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Columns3, LayoutList, Plus, Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { LeadsBoard } from '../components/LeadsBoard';
import { LeadsTable } from '../components/LeadsTable';
import { LeadFormModal } from '../components/LeadFormModal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { formatCurrency } from '../utils/formatCurrency';
import { LEAD_STAGES, TERMINAL_STAGES } from '../utils/leadMeta';

const DEFAULT_PAGINATION = { total: 0, page: 1, limit: 15, pages: 1 };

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
  const queryClient = useQueryClient();
  const canCreateOrMove = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);

  const [viewMode, setViewMode] = useState('board');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [dismissedError, setDismissedError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const prevDebouncedSearchRef = useRef('');
  const leadQueuesRef = useRef(new Map());
  const leadStateRef = useRef(new Map());

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = search.trim();
      if (prevDebouncedSearchRef.current !== nextSearch) {
        prevDebouncedSearchRef.current = nextSearch;
        setDebouncedSearch(nextSearch);
        setPage(1);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const queryParams = useMemo(() => {
    const [sortBy, order] = sortOption.split(':');
    const params = {
      page: viewMode === 'board' ? 1 : page,
      limit: viewMode === 'board' ? 100 : 15,
      sortBy,
      order,
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (stageFilter && viewMode === 'table') params.stage = stageFilter;
    return params;
  }, [viewMode, page, sortOption, debouncedSearch, stageFilter]);

  const activeQueryKey = useMemo(() => queryKeys.leads.list(queryParams), [queryParams]);

  const {
    data,
    isLoading,
    error: queryError,
  } = useQuery({
    queryKey: activeQueryKey,
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/leads', { params: queryParams, signal });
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

      return {
        leads: nextLeads,
        stageSummary: nextSummary,
        openPipelineValue: nextPipelineValue,
        pagination: res.data.pagination || DEFAULT_PAGINATION,
      };
    },
    staleTime: CACHE_TIMES.DYNAMIC_MS,
    placeholderData: keepPreviousData,
  });

  const leads = data?.leads || [];
  const stageSummary = data?.stageSummary || [];
  const openPipelineValue = data?.openPipelineValue || 0;
  const pagination = data?.pagination || DEFAULT_PAGINATION;
  const loadError =
    queryError && queryError !== dismissedError ? queryError.message || 'Unable to load leads' : '';

  const handleStageMove = (lead, targetStage) => {
    if (!lead || !targetStage) return;

    const entry = leadStateRef.current.get(lead.id);
    const fromStage = entry ? entry.displayedStage : lead.stage;
    if (fromStage === targetStage) return;

    const targetQueryKey = activeQueryKey;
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

    queryClient.setQueryData(targetQueryKey, (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        leads: prev.leads.map((item) =>
          item.id === lead.id ? { ...item, stage: targetStage } : item
        ),
        stageSummary: adjustStageSummary(prev.stageSummary, fromStage, targetStage, estimatedValue),
        openPipelineValue: adjustOpenPipelineValue(
          prev.openPipelineValue,
          fromStage,
          targetStage,
          estimatedValue
        ),
      };
    });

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
            queryClient.setQueryData(targetQueryKey, (prev) => {
              if (!prev) return prev;
              const nextLeads = prev.leads.map((item) =>
                item.id === lead.id ? updatedLead : item
              );
              if (updatedLead.stage !== targetStage) {
                return {
                  ...prev,
                  leads: nextLeads,
                  stageSummary: adjustStageSummary(
                    prev.stageSummary,
                    targetStage,
                    updatedLead.stage,
                    estimatedValue
                  ),
                  openPipelineValue: adjustOpenPipelineValue(
                    prev.openPipelineValue,
                    targetStage,
                    updatedLead.stage,
                    estimatedValue
                  ),
                };
              }
              return { ...prev, leads: nextLeads };
            });

            queryClient.setQueryData(queryKeys.leads.detail(lead.id), (prev) =>
              prev ? { ...prev, lead: updatedLead } : prev
            );
          }

          if (TERMINAL_STAGES.includes(confirmedStage) || TERMINAL_STAGES.includes(nextConfirmed)) {
            queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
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

          queryClient.setQueryData(targetQueryKey, (prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              leads: prev.leads.map((item) =>
                item.id === lead.id ? { ...item, stage: rollbackStage } : item
              ),
              stageSummary: adjustStageSummary(
                prev.stageSummary,
                rollbackFrom,
                rollbackStage,
                rollbackValue
              ),
              openPipelineValue: adjustOpenPipelineValue(
                prev.openPipelineValue,
                rollbackFrom,
                rollbackStage,
                rollbackValue
              ),
            };
          });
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
              onClick={() => {
                setViewMode('board');
                setPage(1);
              }}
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
              onClick={() => {
                setViewMode('table');
                setPage(1);
              }}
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
        onDismiss={() => setDismissedError(queryError)}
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
              onChange={(e) => {
                setStageFilter(e.target.value);
                setPage(1);
              }}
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
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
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
          loading={isLoading}
          canCreateOrMove={canCreateOrMove}
          userRole={user?.role || ''}
          onMoveStage={handleStageMove}
        />
      ) : (
        <LeadsTable
          leads={leads}
          pagination={pagination}
          loading={isLoading}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      )}

      <LeadFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(lead) => {
          showToast({ type: 'success', text: `Created lead "${lead.title}".` });
          setPage(1);
          queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
        }}
      />
    </div>
  );
}
