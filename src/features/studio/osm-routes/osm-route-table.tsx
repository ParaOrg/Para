import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { ArrowDownIcon, ArrowUpIcon } from './osm-table-icons';
import type { OsmTableSort, SortKey } from './osm-table-query';

interface OsmRouteTableProps {
  sort: OsmTableSort;
  onSortBy: (key: SortKey) => void;
  children: ReactNode;
}

/** Ref and Stops, which a tablet has no room for: the route's own panel says them there. */
export const COMPUTER_ONLY = 'hidden lg:table-cell';

/** The columns, Figma's widths (71:9); Route takes what is left. */
const COLUMNS: readonly { label: string; className?: string; sortKey?: SortKey }[] = [
  { label: 'Route', sortKey: 'name' },
  { label: 'Ref', className: `w-28 ${COMPUTER_ONLY}`, sortKey: 'ref' },
  { label: 'Last edited', className: 'w-38', sortKey: 'edited' },
  { label: 'Gaps', className: 'w-30', sortKey: 'gaps' },
  { label: 'Stops', className: `w-26 ${COMPUTER_ONLY}` },
  { label: 'In Para', className: 'w-38' },
];

/**
 * The OSM routes table (Figma 71:9): its header, whose sortable columns are buttons, and the rows
 * given. The sorted column says its order in words to a screen reader (aria-sort) and with an
 * arrow to the eye.
 */
export function OsmRouteTable({ sort, onSortBy, children }: OsmRouteTableProps) {
  return (
    <div className="overflow-clip rounded-xl border border-para-border-subtle">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">OSM routes</caption>
        <thead>
          <tr className="h-10 border-b border-para-border-subtle bg-para-surface-sunken">
            {COLUMNS.map(({ label, className, sortKey }) => {
              const isSorted = sortKey === sort.key;
              const ariaSort = sort.direction === 'asc' ? 'ascending' : 'descending';
              return (
                <th
                  key={label}
                  scope="col"
                  aria-sort={isSorted ? ariaSort : undefined}
                  className={cn(
                    'px-2 text-left text-sm/5 font-semibold first:pl-4 last:pr-4',
                    className,
                    isSorted ? 'text-para-text-primary' : 'text-para-text-secondary',
                  )}
                >
                  {sortKey ? (
                    <button
                      type="button"
                      onClick={() => onSortBy(sortKey)}
                      className="flex items-center gap-1 rounded-sm hover:text-para-text-primary"
                    >
                      {label}
                      <span className="sr-only">, sort</span>
                      {isSorted && (
                        <span aria-hidden className="size-3.5 *:size-full">
                          {sort.direction === 'asc' ? <ArrowUpIcon /> : <ArrowDownIcon />}
                        </span>
                      )}
                    </button>
                  ) : (
                    label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
