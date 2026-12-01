/** Rows a page of the table holds (answer 6: 50 a page, with Previous and Next). */
export const PAGE_SIZE = 50;

export interface TablePage<T> {
  rows: T[];
  /** The page shown, from 1: the one asked for, kept within the pages there are. */
  page: number;
  pageCount: number;
  /** The first and last row's place, from 1, for "1–50 of 214"; 0 and 0 when there are none. */
  first: number;
  last: number;
  total: number;
}

/** One page of the rows. A page past the last shows the last; there is always a page 1. */
export function pageOf<T>(rows: readonly T[], page: number): TablePage<T> {
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = Math.min(Math.max(1, Math.floor(page)), pageCount);
  const start = (shown - 1) * PAGE_SIZE;
  const pageRows = rows.slice(start, start + PAGE_SIZE);
  return {
    rows: pageRows,
    page: shown,
    pageCount,
    first: pageRows.length > 0 ? start + 1 : 0,
    last: start + pageRows.length,
    total: rows.length,
  };
}

/** "1,226": counts read with a thousands comma. */
export function formatCount(count: number): string {
  return count.toLocaleString('en-US');
}
