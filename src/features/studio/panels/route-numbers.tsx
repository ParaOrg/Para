import type { RouteFacts } from './route-line-facts';

interface RouteNumbersProps {
  facts: RouteFacts;
}

/**
 * A route's length, fare and stops (Figma 50:223): three figures side by side, or while its fare
 * or its vehicle is not known yet, a line each that says so.
 */
export function RouteNumbers({ facts }: RouteNumbersProps) {
  const { distance, fare, mode, stops, isLoop } = facts;
  const isKnown = fare !== undefined && mode !== undefined;
  const distanceLabel = isLoop ? 'Once round' : 'Distance';
  if (!isKnown) {
    return (
      <dl data-testid="route-numbers" className="flex w-full flex-col gap-2 text-sm/5">
        <Line label={distanceLabel} value={distance} />
        <Line label="Regular fare" value={fare ?? 'Not priced yet'} />
        <Line label="Transport mode" value={mode ?? 'Not set yet'} />
      </dl>
    );
  }
  return (
    <dl data-testid="route-numbers" className="grid w-full grid-cols-3 gap-2">
      <Figure label={distanceLabel} value={distance} />
      <Figure label="Fare" value={fare} />
      <Figure label={stops === 1 ? 'Stop' : 'Stops'} value={String(stops)} />
    </dl>
  );
}

interface FactProps {
  label: string;
  value: string;
}

function Figure({ label, value }: FactProps) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end">
      <dt className="text-sm/5 text-para-text-secondary">{label}</dt>
      <dd className="text-base/6 font-bold break-words text-para-text-primary">{value}</dd>
    </div>
  );
}

function Line({ label, value }: FactProps) {
  return (
    <div className="flex gap-2">
      <dt className="w-30 shrink-0 text-para-text-secondary">{label}</dt>
      <dd className="min-w-0 font-medium text-para-text-primary">{value}</dd>
    </div>
  );
}
