import { distanceAlong } from '../drawing/point-places';

interface DrawFactsProps {
  metres: number;
  points: number;
  /** How much of it goes straight, by hand or for want of the router's answer. */
  straightM: number;
}

/** The line in three numbers (the studio's Figma, D2): how long, how many points, how much straight. */
export function DrawFacts({ metres, points, straightM }: DrawFactsProps) {
  return (
    <dl data-testid="draw-facts" className="grid shrink-0 grid-cols-3">
      <Fact label="Distance" value={distanceAlong(metres)} />
      <Fact label="Points" value={String(points)} />
      <Fact label="Straight" value={distanceAlong(straightM)} />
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
