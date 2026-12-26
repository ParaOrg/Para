import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { ArrowDownIcon, ArrowUpIcon } from './osm-table-icons';
import type { OsmTableSort, SortKey } from './osm-table-query';

interface OsmRouteTableProps {
  sort: OsmTableSort;
  onSortBy: (key: SortKey) => void;
  /** The rows, or a state (loading, empty, error) spanning the table. */
  children: ReactNode;
}

/** The columns, Figma's widths (4996:2800); Name takes what is left. */
const COLUMNS: readonly { label: string; width: string; sortKey?: SortKey }[] = [
  { label: 'Mode', width: 'w-30' },
  { label: 'Ref', width: 'w-20', sortKey: 'ref' },
  { label: 'Name', width: '', sortKey: 'name' },
  { label: 'Network', width: 'w-37.5' },
  { label: 'Last edited', width: 'w-30', sortKey: 'edited' },
  { label: 'Version', width: 'w-18' },
  { label: 'Gaps', width: 'w-22', sortKey: 'gaps' },
  { label: 'Stops', width: 'w-16' },
  { label: 'In Para', width: 'w-31' },
];

/** How many columns a state's one cell spans. */
export const COLUMN_COUNT = COLUMNS.length;

/**
 * The OSM routes table (4997:2760): its header, whose sortable columns are buttons (Last edited,
 * Name, Ref, Gaps), and the rows given. The sorted column says its order in words to a screen
 * reader (aria-sort) and with an arrow to the eye.
 */
export function OsmRouteTable({ sort, onSortBy, children }: OsmRouteTableProps) {
  return (
    <div className="overflow-clip rounded-xl border border-stroke-secondary">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">OSM routes</caption>
        <thead>
          <tr className="h-10 border-b border-stroke-default bg-para-surface-sunken">
            {COLUMNS.map(({ label, width, sortKey }) => {
              const isSorted = sortKey === sort.key;
              const ariaSort = sort.direction === 'asc' ? 'ascending' : 'descending';
              return (
                <th
                  key={label}
                  scope="col"
                  aria-sort={isSorted ? ariaSort : undefined}
                  className={cn(
                    'px-2 text-left text-xs/4 font-semibold first:pl-4 last:pr-4',
                    width,
                    isSorted ? 'text-text-primary' : 'text-text-tertiary',
                  )}
                >
                  {sortKey ? (
                    <button
                      type="button"
                      onClick={() => onSortBy(sortKey)}
                      className="flex items-center gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-para-border-focus"
                    >
                      {label}
                      <span className="sr-only">, sort</span>
                      {isSorted && (
                        <span aria-hidden className="size-3 *:size-full">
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
