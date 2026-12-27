import { Button } from '@/design-system/primitives/button';

import { splitAtTurnaround, turnaroundIndex, type RouteLine } from './seed-points';

interface StartDrawingButtonsProps<TRoute extends RouteLine> {
  route: TRoute;
  /** Not a line to recommend: no button stands out. */
  isDiscouraged?: boolean;
  onStart: (route: TRoute, part: RouteLine) => void;
}

/** Start drawing, or one button for each half of a route that goes out and comes back (Figma 72:531). */
export function StartDrawingButtons<TRoute extends RouteLine>({
  route,
  isDiscouraged = false,
  onStart,
}: StartDrawingButtonsProps<TRoute>) {
  const turn = turnaroundIndex(route);
  const start = (label: string, part: RouteLine) =>
    isDiscouraged ? (
      <Button variant="secondary" label={label} onClick={() => onStart(route, part)} />
    ) : (
      <Button variant="primary" label={label} onClick={() => onStart(route, part)} />
    );
  if (turn === null) {
    return <div className="grid">{start('Start drawing', route)}</div>;
  }
  const [out, back] = splitAtTurnaround(route, turn);
  return (
    <>
      <p className="text-sm/5 text-para-text-secondary">
        This route goes out and comes back. Draw one way at a time.
      </p>
      <div className="grid gap-2">
        {start('Draw the way out', out)}
        <Button
          variant="secondary"
          label="Draw the way back"
          onClick={() => onStart(route, back)}
        />
      </div>
    </>
  );
}
