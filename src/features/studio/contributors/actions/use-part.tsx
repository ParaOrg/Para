import { useId, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { lineLength, sliceLine, type LngLat } from '@/shared/utils/geo';

import { kilometres } from '../contribution-format';

interface UsePartProps {
  id: string;
  /** The ride's line, in time order. */
  line: readonly LngLat[];
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onUse: (part: LngLat[]) => void;
}

/** The slider's step, in metres: finer than a stop's spacing, coarse enough to drag. */
const STEP_M = 50;
/** The shortest part worth drawing a route from. */
const MIN_PART_M = 200;

/**
 * Take a part: a ride often covers more than one route (a transfer the contributor did not mark,
 * or a long ride past the stretch being mapped). Two sliders pick where the part starts and ends,
 * in kilometres along the ride, and that stretch goes to the Playground as Use this line sends the
 * whole. The editor sees it there and can undo. Its ends are left unnamed: the recording's start
 * and end names are the whole ride's.
 */
export function UsePart({ id, line, isStarting, onUse }: UsePartProps) {
  const fieldId = useId();
  const totalM = lineLength(line);
  const [fromM, setFromM] = useState(0);
  const [toM, setToM] = useState(totalM);
  const ends = [
    { name: 'From', value: fromM, set: (m: number) => setFromM(Math.min(m, toM)) },
    { name: 'To', value: toM, set: (m: number) => setToM(Math.max(m, fromM)) },
  ];
  return (
    <div
      id={id}
      role="group"
      aria-label="Take a part"
      className="flex w-full flex-col gap-2 text-sm/5"
    >
      {ends.map(({ name, value, set }) => (
        <div key={name} className="flex flex-col gap-1">
          <label htmlFor={`${fieldId}-${name}`} className="font-medium text-text-primary">
            {name} {kilometres(value)}
          </label>
          <input
            id={`${fieldId}-${name}`}
            type="range"
            min={0}
            max={totalM}
            step={STEP_M}
            className="w-full accent-brand-surface"
            value={value}
            onChange={(event) => set(Number(event.target.value))}
          />
        </div>
      ))}
      <Button
        variant="secondary"
        size="small"
        label={`Use this part · ${kilometres(toM - fromM)}`}
        disabled={toM - fromM < MIN_PART_M || isStarting}
        onClick={() => onUse(sliceLine(line, fromM, toM))}
      />
    </div>
  );
}
