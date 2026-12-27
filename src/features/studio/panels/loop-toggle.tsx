import { useId } from 'react';

import { LOOP_WORD } from '@/features/routes/model/routes';

interface LoopToggleProps {
  isLoop: boolean;
  /** An ikot is made one or not and stays so: locked in Edit route, on a retried save. */
  isLocked: boolean;
  /** Among a route's details, where its words are enough: what it means is read out alone. */
  isShort?: boolean;
  onChange: (isLoop: boolean) => void;
}

/**
 * Whether the line is an ikot: a route that goes round one way with no ends,
 * called by its signboard. Ticked for
 * itself when the line was closed on its own first point.
 */
export function LoopToggle({ isLoop, isLocked, isShort = false, onChange }: LoopToggleProps) {
  const ids = useId();
  return (
    <div>
      <label
        htmlFor={ids}
        className="flex items-center gap-2 text-base/6 font-medium text-para-text-primary"
      >
        <input
          id={ids}
          type="checkbox"
          data-testid="save-loop-toggle"
          aria-describedby={`${ids}-hint`}
          checked={isLoop}
          disabled={isLocked}
          onChange={(e) => onChange(e.target.checked)}
          className="size-5 accent-para-action-primary"
        />
        {LOOP_WORD}: goes round, no ends
      </label>
      <p
        id={`${ids}-hint`}
        className={isShort && !isLocked ? 'sr-only' : 'mt-1 text-xs/4 text-para-text-secondary'}
      >
        {isLocked
          ? 'A route is made an ikot or not, and stays so.'
          : 'No head, no tail, one direction: the jeep goes round the way this line was drawn.'}
      </p>
    </div>
  );
}
