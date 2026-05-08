import { useState, useEffect, useMemo } from "react";

const DEFAULT_PAGE_SIZE = 10;

/**
 * Client-side pagination over an array.
 *
 * @param {Array|null} data     - The full dataset (null while loading).
 * @param {number}     pageSize - Rows per page (default 10).
 * @returns {{ page, setPage, pageData, totalPages, totalItems }}
 */
export function usePagination(data, pageSize = DEFAULT_PAGE_SIZE) {
  const [page, setPage] = useState(1);

  // Reset to page 1 whenever the underlying data changes (e.g. tab switch or filter).
  useEffect(() => {
    setPage(1);
  }, [data]);

  const totalItems = data?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const pageData = useMemo(() => {
    if (!data) return [];
    const start = (page - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, page, pageSize]);

  return { page, setPage, pageData, totalPages, totalItems };
}
