import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Label shown after total count, e.g. "users" or "applications" */
  itemLabel?: string;
  pageSizeOptions?: number[];
}

export default function Pagination({
  page,
  totalPages,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'items',
  pageSizeOptions = [5, 10, 25, 50],
}: PaginationProps) {
  // Build page number list with ellipsis
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1)
    .reduce<(number | '…')[]>((acc, n, i, arr) => {
      if (i > 0 && (n as number) - (arr[i - 1] as number) > 1) acc.push('…');
      acc.push(n);
      return acc;
    }, []);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-sm" style={{ color: '#A0AEC0' }}>
      {/* Left: rows-per-page selector */}
      <div className="flex items-center gap-2">
        <span className="text-xs">Rows per page:</span>
        <select
          value={pageSize}
          onChange={(e) => {
            onPageSizeChange(Number(e.target.value));
            onPageChange(1);
          }}
          className="rounded px-2 py-1 text-xs focus:outline-none"
          style={{ border: '1px solid #E8EDF5', color: '#1B254B', background: '#fff' }}
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
        <span className="text-xs">
          {totalCount === 0
            ? '0 results'
            : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalCount)} of ${totalCount} ${itemLabel}`}
        </span>
      </div>

      {/* Right: page buttons — only show when more than 1 page */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page === 1}
            className="p-1.5 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100"
            style={{ border: '1px solid #E8EDF5' }}
          >
            <ChevronLeft size={15} />
          </button>

          {pages.map((n, i) =>
            n === '…' ? (
              <span key={`e${i}`} className="px-1" style={{ color: '#A0AEC0' }}>…</span>
            ) : (
              <button
                key={n}
                onClick={() => onPageChange(n as number)}
                className="w-8 h-8 rounded text-xs font-medium transition-colors"
                style={
                  page === n
                    ? { background: '#4318FF', color: '#FFFFFF', border: '1px solid #4318FF' }
                    : { border: '1px solid #E8EDF5', color: '#1B254B' }
                }
              >
                {n}
              </button>
            )
          )}

          <button
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="p-1.5 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100"
            style={{ border: '1px solid #E8EDF5' }}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
