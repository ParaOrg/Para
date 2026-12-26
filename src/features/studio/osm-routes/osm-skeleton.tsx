/** How many stand in while the index loads: a screen's worth. */
const ROWS = Array.from({ length: 10 }, (_, row) => row);

const BAR = 'block max-w-full rounded-full bg-para-surface-sunken motion-safe:animate-pulse';

/** A tile and two bars, where a route's vehicle and its words will be. */
function SkeletonRoute() {
  return (
    <span className="flex items-center gap-3">
      <span className="size-8 shrink-0 rounded-lg bg-para-surface-sunken motion-safe:animate-pulse" />
      <span className="flex min-w-0 flex-col gap-2">
        <span className={`${BAR} h-3 w-55`} />
        <span className={`${BAR} h-2.5 w-35`} />
      </span>
    </span>
  );
}

/** The table's rows still to come. Hidden from a screen reader, which hears the page's status. */
export function OsmSkeletonRows() {
  return ROWS.map((row) => (
    <tr key={row} aria-hidden className="h-14.5 border-b border-para-border-subtle last:border-b-0">
      <td colSpan={6} className="px-4">
        <SkeletonRoute />
      </td>
    </tr>
  ));
}

/** The same on a phone, as the cards still to come. */
export function OsmSkeletonCards() {
  return (
    <ul aria-hidden className="flex flex-col gap-3">
      {ROWS.map((row) => (
        <li key={row} className="rounded-xl border border-para-border-subtle p-3">
          <SkeletonRoute />
        </li>
      ))}
    </ul>
  );
}
