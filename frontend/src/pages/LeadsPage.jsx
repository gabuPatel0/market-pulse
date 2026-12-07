import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Columns3,
  GripVertical,
  LayoutList,
  Plus,
  Search,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { LeadFormModal } from '../components/LeadFormModal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';
import { formatCurrency } from '../utils/formatCurrency';
import {
  ACTIVE_PIPELINE_STAGES,
  LEAD_STAGES,
  STAGE_BADGE_CLASSES,
  TERMINAL_STAGES,
} from '../utils/leadMeta';

export function LeadsPage() {
  const { user } = useAuth();
  const canCreateOrMove = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);

  const [viewMode, setViewMode] = useState('board');
  const [leads, setLeads] = useState([]);
  const [openPipelineValue, setOpenPipelineValue] = useState(0);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, pages: 1 });
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);

  const fetchLeads = useCallback(
    async (page = 1) => {
      setLoading(true);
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

        const res = await axiosClient.get('/leads', { params });
        setLeads(res.data.leads || []);
        setOpenPipelineValue(res.data.openPipelineValue || 0);
        setPagination(res.data.pagination || { total: 0, page: 1, limit: 15, pages: 1 });
      } catch (err) {
        setNotice({ type: 'error', text: err.message || 'Unable to load leads' });
      } finally {
        setLoading(false);
      }
    },
    [viewMode, search, stageFilter, sortOption]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLeads(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchLeads]);

  const getNextStage = (currentStage) => {
    const idx = ACTIVE_PIPELINE_STAGES.indexOf(currentStage);
    if (idx === -1) return null;
    if (idx < ACTIVE_PIPELINE_STAGES.length - 1) return ACTIVE_PIPELINE_STAGES[idx + 1];
    return 'Converted';
  };

  const canDragLead = (lead) =>
    canCreateOrMove && (!TERMINAL_STAGES.includes(lead.stage) || user?.role === 'Admin');

  const handleStageMove = async (lead, targetStage) => {
    if (!lead || !targetStage || lead.stage === targetStage) return;
    setNotice(null);
    const previousLeads = leads;
    setLeads((prev) =>
      prev.map((item) => (item.id === lead.id ? { ...item, stage: targetStage } : item))
    );
    try {
      await axiosClient.patch(`/leads/${lead.id}`, { stage: targetStage });
      setNotice({ type: 'success', text: `Moved "${lead.title}" to ${targetStage}.` });
      fetchLeads(pagination.page);
    } catch (err) {
      setLeads(previousLeads);
      setNotice({ type: 'error', text: err.message || 'Unable to update stage' });
    }
  };

  const handleDropOnStage = (e, targetStage) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggedLeadId;
    setDragOverStage(null);
    setDraggedLeadId(null);
    if (!droppedId) return;
    const lead = leads.find((item) => item.id === droppedId);
    if (!lead || !canDragLead(lead)) return;
    handleStageMove(lead, targetStage);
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

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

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
        <div className="flex gap-3 overflow-x-auto pb-2 overscroll-x-contain">
          {LEAD_STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage);
            const stageTotal = stageLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0);
            const isDropTarget = dragOverStage === stage;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  if (!canCreateOrMove) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverStage !== stage) setDragOverStage(stage);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    setDragOverStage((prev) => (prev === stage ? null : prev));
                  }
                }}
                onDrop={(e) => handleDropOnStage(e, stage)}
                className={`w-64 shrink-0 mp-panel flex flex-col transition-colors ${
                  isDropTarget ? 'ring-2 ring-blue-600 bg-blue-50/40' : ''
                }`}
              >
                <div className="border-b border-slate-200 bg-[#f1f4f8] px-3.5 py-2.5 flex items-center justify-between">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STAGE_BADGE_CLASSES[stage]}`}
                  >
                    {stage}
                  </span>
                  <span className="text-xs font-medium tabular-nums text-slate-600">
                    {stageLeads.length} · {formatCurrency(stageTotal)}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 min-h-[200px]">
                  {loading ? (
                    <div
                      className="h-20 rounded-lg bg-slate-100 animate-pulse"
                      aria-hidden="true"
                    />
                  ) : stageLeads.length === 0 ? (
                    <p
                      className={`py-8 text-center text-xs ${
                        isDropTarget ? 'font-medium text-blue-700' : 'text-slate-500'
                      }`}
                    >
                      {isDropTarget ? `Drop to move to ${stage}` : 'No deals in stage'}
                    </p>
                  ) : (
                    stageLeads.map((lead) => {
                      const nextStage = getNextStage(lead.stage);
                      const draggableEnabled = canDragLead(lead);
                      const isDragging = draggedLeadId === lead.id;

                      return (
                        <div
                          key={lead.id}
                          draggable={draggableEnabled}
                          onDragStart={(e) => {
                            if (!draggableEnabled) return;
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', lead.id);
                            setDraggedLeadId(lead.id);
                          }}
                          onDragEnd={() => {
                            setDraggedLeadId(null);
                            setDragOverStage(null);
                          }}
                          className={`rounded-lg border border-slate-200 bg-[#f8f9fb] p-3 space-y-2 transition-[border-color,opacity] ${
                            draggableEnabled
                              ? 'cursor-grab active:cursor-grabbing hover:border-slate-300'
                              : ''
                          } ${isDragging ? 'opacity-50 border-blue-400' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <Link
                              to={`/leads/${lead.id}`}
                              className="block text-sm font-medium text-slate-900 hover:text-blue-700"
                            >
                              {lead.title}
                            </Link>
                            {draggableEnabled && (
                              <GripVertical
                                className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="text-xs text-slate-600">
                            {lead.company?.name || 'Company'}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-xs font-semibold tabular-nums text-slate-900">
                              {formatCurrency(lead.estimatedValue)}
                            </span>
                            {canCreateOrMove &&
                              nextStage &&
                              !TERMINAL_STAGES.includes(lead.stage) && (
                                <button
                                  type="button"
                                  onClick={() => handleStageMove(lead, nextStage)}
                                  aria-label={`Move ${lead.title} to ${nextStage}`}
                                  title={`Move to ${nextStage}`}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800"
                                >
                                  <span>{nextStage}</span>
                                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                </button>
                              )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mp-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="mp-th">Lead</th>
                  <th className="mp-th">Company</th>
                  <th className="mp-th">Stage</th>
                  <th className="mp-th text-right">Value</th>
                  <th className="mp-th">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <TableSkeleton columns={['w-44', 'w-32', 'w-20', 'w-20', 'w-28']} />
                ) : leads.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center">
                      <Briefcase className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                      <p className="mt-2 text-sm font-medium text-slate-900">No leads found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Create a lead or adjust your active stage and search filters.
                      </p>
                    </td>
                  </tr>
                ) : (
                  leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-medium">
                        <Link to={`/leads/${lead.id}`} className="text-blue-700 hover:underline">
                          {lead.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {lead.company ? (
                          <Link
                            to={`/companies/${lead.company.id}`}
                            className="hover:text-blue-700 hover:underline"
                          >
                            {lead.company.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STAGE_BADGE_CLASSES[lead.stage]}`}
                        >
                          {lead.stage}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                        {formatCurrency(lead.estimatedValue)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{lead.assignedTo?.name || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            pagination={pagination}
            itemLabel="leads"
            loading={loading}
            onPageChange={(nextPage) => fetchLeads(nextPage)}
          />
        </div>
      )}

      <LeadFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(lead) => {
          setNotice({ type: 'success', text: `Created lead "${lead.title}".` });
          fetchLeads(1);
        }}
      />
    </div>
  );
}
