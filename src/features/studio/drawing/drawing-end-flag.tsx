import { Tooltip } from '@/design-system/primitives/tooltip';
import { RouteLineEndingsLabel } from '@/features/routes/map/route-line-endings-label';

import { useToggletip } from './use-toggletip';

export type DrawingEndKind = 'start' | 'end';

interface DrawingEndFlagProps {
  kind: DrawingEndKind;
  /** The end's place; '' for none yet, and the flag says only Start or End. */
  name: string;
  /** Why the name is only a guess: the flag is then a toggletip that shows it. */
  note?: string | null;
}

const WORD = { start: 'Start', end: 'End' } satisfies Record<DrawingEndKind, string>;

/**
 * The note's bubble, to the flag's right: the gap is padding, so the pointer can cross to it.
 * Its pointer-events change with the fade (`transition-discrete`), so while the hover waits
 * delay/tooltip the unseen bubble takes no press meant for the map.
 */
const BUBBLE =
  'absolute top-1/2 left-full z-20 -translate-y-1/2 pl-2.75 transition-[opacity,translate,pointer-events] transition-discrete ';
const BUBBLE_SHOWN = 'pointer-events-auto translate-x-0 opacity-100 duration-base ease-enter';
const BUBBLE_HIDDEN = 'pointer-events-none -translate-x-1 opacity-0 duration-quick ease-exit';

/**
 * One end of a route being drawn, flagged as the public map flags a ride's ends: its own
 * RouteLineEndingsLabel (3848:12135), Start's green or End's red with the word before the name, so
 * colour is never the only signal (Figma 5134:2780 and 5134:2787). The pointer under it points at
 * the drawing's point.
 *
 * A flag with a note is a toggletip (useToggletip): a button that shows the note in a Tooltip to
 * its right (5134:2794) on hover or a press, and says it in a live region when pressed. One
 * without takes no taps, which reach the map beneath.
 */
export function DrawingEndFlag({ kind, name, note = null }: DrawingEndFlagProps) {
  const { rootRef, rootProps, buttonProps, isOpen, isShown, isByPointer } = useToggletip();
  const label = (
    <RouteLineEndingsLabel variant={kind === 'start' ? 'head' : 'tail'} name={name} livery={null} />
  );
  if (!note) {
    return (
      <div data-part="flag" className="pointer-events-none flex max-w-64 flex-col items-center">
        {label}
      </div>
    );
  }
  return (
    <div
      ref={rootRef}
      {...rootProps}
      data-part="flag"
      className="relative flex max-w-64 flex-col items-center"
    >
      <button
        type="button"
        aria-label={`${WORD[kind]}${name ? `: ${name}` : ''}, about this end`}
        {...buttonProps}
        className="pointer-events-auto flex max-w-full cursor-pointer flex-col items-center rounded-full"
      >
        {label}
      </button>
      <span
        aria-hidden
        data-part="note"
        className={
          BUBBLE + (isShown ? BUBBLE_SHOWN : BUBBLE_HIDDEN) + (isByPointer ? ' delay-tooltip' : '')
        }
      >
        <Tooltip position="left" label={note} />
      </span>
      <span role="status" className="sr-only">
        {isOpen ? note : ''}
      </span>
    </div>
  );
}
