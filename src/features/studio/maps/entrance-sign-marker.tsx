import type { ComponentPropsWithRef } from 'react';

import { EntranceSign } from '@/features/routes/cards/entrance-sign';
import type { EntranceSignSize } from '@/features/routes/cards/entrance-sign-svg';
import type { Entrance } from '@/features/routes/model/entrance';
import { cn } from '@/shared/utils/cn';

interface EntranceSignMarkerProps extends Omit<
  ComponentPropsWithRef<'button'>,
  | 'type'
  | 'children'
  | 'className'
  | 'style'
  | 'dangerouslySetInnerHTML'
  | 'aria-pressed'
  | 'disabled'
> {
  entrance: Entrance;
  size?: EntranceSignSize;
  /** Picked, or being dragged: the brand's frame. */
  isSelected?: boolean;
}

/** The frame takes the room the button's own padding has at rest, so the sign never shifts. */
const FRAME = {
  rest: 'p-1.5',
  selected: 'border-2 border-para-border-selected bg-para-surface-default p-1',
};

/**
 * A station's entry point on the studio's map, to pick and move (5422:3306): the EntranceSign
 * commuters see, in a button named by its full words unless an `aria-label` says more. From the
 * keyboard it wears two outlines, white inside dark, so one of them shows on any ground.
 */
export function EntranceSignMarker({
  entrance,
  size,
  isSelected = false,
  ...button
}: EntranceSignMarkerProps) {
  return (
    <button
      {...button}
      type="button"
      aria-pressed={isSelected}
      className={cn(
        // No pan or scroll from a finger on the sign: the page may be dragging it.
        'block touch-none rounded-xl ring-para-surface-default outline-para-surface-inverse focus-visible:ring-2 focus-visible:outline-2 focus-visible:outline-offset-3',
        isSelected ? FRAME.selected : FRAME.rest,
      )}
    >
      <EntranceSign entrance={entrance} size={size} />
    </button>
  );
}
