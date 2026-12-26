import { distanceAlong } from '../drawing/point-places';

interface DrawFactsProps {
  metres: number;
  points: number;
  /** How much of it goes straight, by hand or for want of the router's answer. */
  straightM: number;
  /** How much of it runs a saved line it was extended from or follows; 0 for none. */
  sharedM: number;
}

/**
 * The line in three numbers (the studio's Figma, D2): how long, how many points, how much straight,
 * or, once it shares a saved line's road (D9, D10), how much of that.
 */
export function DrawFacts({ metres, points, straightM, sharedM }: DrawFactsProps) {
  return (
    <dl data-testid="draw-facts" className="grid shrink-0 grid-cols-3">
      <Fact label="Distance" value={distanceAlong(metres)} />
      <Fact label="Points" value={String(points)} />
      {sharedM > 0 ? (
        <Fact label="Shared" value={distanceAlong(sharedM)} />
      ) : (
        <Fact label="Straight" value={distanceAlong(straightM)} />
      )}
    </dl>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm/5 text-para-text-secondary">{label}</dt>
      <dd className="text-base font-bold">{value}</dd>
    </div>
  );
}
