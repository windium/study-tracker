export default function Pagination({ page, limit, total, onPageChange }) {
  const pageCount = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pagination">
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        ← Previous
      </button>
      <span>
        Page {page} of {pageCount} · {total} task{total === 1 ? '' : 's'}
      </span>
      <button type="button" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        Next →
      </button>
    </div>
  );
}
