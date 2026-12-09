import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GripVertical } from 'lucide-react';
import { formatCurrency } from '../utils/formatCurrency';
import {
  ACTIVE_PIPELINE_STAGES,
  LEAD_STAGES,
  STAGE_BADGE_CLASSES,
  TERMINAL_STAGES,
} from '../utils/leadMeta';

const getNextStage = (currentStage) => {
  const idx = ACTIVE_PIPELINE_STAGES.indexOf(currentStage);
  if (idx === -1) return null;
  if (idx < ACTIVE_PIPELINE_STAGES.length - 1) return ACTIVE_PIPELINE_STAGES[idx + 1];
  return 'Converted';
};

export function LeadsBoard({
  leads = [],
  stageSummary = [],
  loading = false,
  canCreateOrMove = false,
  userRole = '',
  onMoveStage,
}) {
  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);

  const canDragLead = (lead) =>
    canCreateOrMove && (!TERMINAL_STAGES.includes(lead.stage) || userRole === 'Admin');

  const handleDropOnStage = (e, targetStage) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggedLeadId;
    setDragOverStage(null);
    setDraggedLeadId(null);
    if (!droppedId) return;
    const lead = leads.find((item) => item.id === droppedId);
    if (!lead || !canDragLead(lead)) return;
    onMoveStage(lead, targetStage);
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-2 overscroll-x-contain">
      {LEAD_STAGES.map((stage) => {
        const stageLeads = leads.filter((l) => l.stage === stage);
        const summaryRow = stageSummary.find((row) => row.stage === stage);
        const stageCount = summaryRow ? Number(summaryRow.count) || 0 : stageLeads.length;
        const stageTotal = summaryRow
          ? Number(summaryRow.value) || 0
          : stageLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0);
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
                {stageCount} · {formatCurrency(stageTotal)}
              </span>
            </div>

            <div className="p-2.5 space-y-2.5 min-h-[200px]">
              {loading ? (
                <div className="h-20 rounded-lg bg-slate-100 animate-pulse" aria-hidden="true" />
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
                      <p className="text-xs text-slate-600">{lead.company?.name || 'Company'}</p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-semibold tabular-nums text-slate-900">
                          {formatCurrency(lead.estimatedValue)}
                        </span>
                        {canCreateOrMove && nextStage && !TERMINAL_STAGES.includes(lead.stage) && (
                          <button
                            type="button"
                            onClick={() => onMoveStage(lead, nextStage)}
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
              {!loading && stageCount > stageLeads.length && (
                <p className="pt-1 text-center text-[11px] tabular-nums text-slate-500">
                  Showing {stageLeads.length} of {stageCount} (switch to List view to paginate all)
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
