export default function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  perPage,
}) {
  const showCount = totalItems != null && perPage != null;
  const showNav = totalPages > 1;

  if (!showCount && !showNav) return null;

  const start = showCount ? (page - 1) * perPage + 1 : null;
  const end = showCount ? Math.min(page * perPage, totalItems) : null;

  const getPageItems = () => {
    const delta = 2;
    const windowStart = Math.max(2, page - delta);
    const windowEnd = Math.min(totalPages - 1, page + delta);
    const items = [];

    items.push(1);

    if (windowStart > 2) items.push("ellipsis-start");
    for (let p = windowStart; p <= windowEnd; p++) items.push(p);
    if (windowEnd < totalPages - 1) items.push("ellipsis-end");

    if (totalPages > 1) items.push(totalPages);

    return items;
  };

  return (
    <div>
      {showCount && (
        <p className="text-muted text-center small mb-1">
          Showing {start}–{end} of {totalItems}
        </p>
      )}
      {showNav && (
        <nav aria-label="Pagination">
          <ul className="pagination justify-content-center mb-0">
            <li className={`page-item ${page === 1 ? "disabled" : ""}`}>
              <button
                className="page-link"
                onClick={() => onPageChange(page - 1)}
                disabled={page === 1}
              >
                Previous
              </button>
            </li>
            {getPageItems().map((p) =>
              typeof p === "string" ? (
                <li key={p} className="page-item disabled">
                  <span className="page-link">…</span>
                </li>
              ) : (
                <li
                  key={p}
                  className={`page-item ${p === page ? "active" : ""}`}
                >
                  <button
                    className="page-link"
                    onClick={() => onPageChange(p)}
                    aria-current={p === page ? "page" : undefined}
                  >
                    {p}
                  </button>
                </li>
              ),
            )}
            <li
              className={`page-item ${page === totalPages ? "disabled" : ""}`}
            >
              <button
                className="page-link"
                onClick={() => onPageChange(page + 1)}
                disabled={page === totalPages}
              >
                Next
              </button>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
