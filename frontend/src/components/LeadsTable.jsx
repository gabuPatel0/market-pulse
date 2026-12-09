import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';
import { PaginationBar, TableSkeleton } from './ui/TablePrimitives';
import { formatCurrency } from '../utils/formatCurrency';
import { STAGE_BADGE_CLASSES } from '../utils/leadMeta';

export function LeadsTable({ leads = [], pagination, loading = false, onPageChange }) {
  return (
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
        onPageChange={onPageChange}
      />
    </div>
  );
}
