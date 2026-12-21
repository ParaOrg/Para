/** How many rows stand in while the index loads: a screen's worth. */
const ROWS = 10;
/** Each column's bar, Figma's SkeletonRow (4996:2833). */
const BARS = ['w-16', 'w-12', 'w-55', 'w-20', 'w-16', 'w-8', 'w-12', 'w-8', 'w-16'];

/**
 * The table's loading state (5001:5024): grey bars where the rows will be. Hidden from a screen
 * reader, which hears the page's "Loading OSM routes" instead.
 */
export function OsmSkeletonRows() {
  return Array.from({ length: ROWS }, (_, row) => (
    <tr key={row} aria-hidden className="h-15 border-b border-stroke-default last:border-b-0">
      {BARS.map((width, column) => (
        <td key={column} className="px-2 first:pl-4 last:pr-4">
          <span
            className={`block h-2.5 max-w-full rounded-full bg-bg-fill-secondary motion-safe:animate-pulse ${width}`}
          />
          {column === 2 && (
            <span className="mt-1.5 block h-2 w-35 max-w-full rounded-full bg-bg-fill-secondary motion-safe:animate-pulse" />
          )}
        </td>
      ))}
    </tr>
  ));
}
