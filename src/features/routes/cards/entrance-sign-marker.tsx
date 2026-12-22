import type { ComponentPropsWithRef } from 'react';

import { cn } from '@/shared/utils/cn';

import { EntranceSign, type EntranceSignProps } from './entrance-sign';

type EntranceSignMarkerProps = Omit<
  ComponentPropsWithRef<'button'>,
  'type' | 'children' | 'className' | 'style' | 'dangerouslySetInnerHTML' | 'aria-pressed'
> &
  Omit<EntranceSignProps, 'isDecorative'> & {
    /** Picked, or being dragged: the thick brand frame. */
    isSelected?: boolean;
  };

/** The frame takes the room the button's own padding has at rest, so the sign never shifts. */
const FRAME = {
  rest: 'p-1.5',
  selected: '-m-1 border-3 border-brand-surface bg-brand-surface-pale p-1.75',
};

/**
 * An EntranceSign that can be picked and moved on a map (5422:3306): a button named by the sign's
 * full words, unless an `aria-label` says more. From the keyboard it wears two outlines, white
 * inside dark, so one of them shows on any ground.
 */
export function EntranceSignMarker({
  line,
  way,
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
        'block touch-none rounded-xl ring-stroke-light outline-stroke-dark focus-visible:ring-2 focus-visible:outline-2 focus-visible:outline-offset-3',
        isSelected ? FRAME.selected : FRAME.rest,
      )}
    >
      <EntranceSign line={line} way={way} size={size} />
    </button>
  );
}
