import { useMemo, useState } from 'react';
import { paginate } from '../lib/utils';

export function usePagination<T>(rows: T[], perPage = 10) {
  const [page, setPage] = useState(1);
  const { slice, pages, total } = useMemo(
    () => paginate(rows, page, perPage),
    [rows, page, perPage]
  );
  return { page, setPage, pages, total, slice };
}
