export function TableSkeleton({ rows = 4, columns = ['w-36', 'w-24', 'w-20', 'w-16', 'w-24'] }) {
  return Array.from({ length: rows }).map((_, rowIdx) => (
    <tr key={rowIdx} aria-hidden="true">
      {columns.map((widthClass, colIdx) => (
        <td key={colIdx} className="px-4 py-3.5">
          <div
            className={`h-4 rounded bg-slate-200/80 animate-pulse ${widthClass} ${
              colIdx === columns.length - 1 ? 'ml-auto' : ''
            }`}
          />
        </td>
      ))}
    </tr>
  ));
}

export function PaginationBar({ pagination, itemLabel = 'items', loading = false, onPageChange }) {
  if (!pagination || pagination.pages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
      <span className="tabular-nums">
        Page {pagination.page} of {pagination.pages}
        {typeof pagination.total === 'number' ? ` · ${pagination.total} ${itemLabel}` : ''}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagination.page <= 1 || loading}
          onClick={() => onPageChange(pagination.page - 1)}
          className="mp-btn-secondary px-3 py-1 text-xs"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={pagination.page >= pagination.pages || loading}
          onClick={() => onPageChange(pagination.page + 1)}
          className="mp-btn-secondary px-3 py-1 text-xs"
        >
          Next
        </button>
      </div>
    </div>
  );
}
