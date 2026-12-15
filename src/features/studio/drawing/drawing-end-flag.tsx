import { useId } from 'react';

import { Tooltip } from '@/design-system/primitives/tooltip';
import { RouteLineEndingsLabel } from '@/features/routes/map/route-line-endings-label';

export type DrawingEndKind = 'start' | 'end';

interface DrawingEndFlagProps {
  kind: DrawingEndKind;
  /** The end's place; '' for none yet, and the flag says only Start or End. */
  name: string;
  /** Why the name is only a guess, shown beside the flag on hover and on keyboard focus. */
  note?: string | null;
}

/**
 * One end of a route being drawn, flagged as the public map flags a ride's ends: its own
 * RouteLineEndingsLabel (3848:12135), Start's green or End's red with the word before the name, so
 * colour is never the only signal (Figma 5134:2780 and 5134:2787). The pointer under it points at
 * the drawing's point.
 *
 * A flag with a note is a button a keyboard reaches, the note its description and its Tooltip to
 * the right (5134:2794); one without takes no taps, which reach the map beneath.
 */
export function DrawingEndFlag({ kind, name, note = null }: DrawingEndFlagProps) {
  const noteId = useId();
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
    <div data-part="flag" className="group/flag relative flex max-w-64 flex-col items-center">
      <button
        type="button"
        aria-describedby={noteId}
        className="pointer-events-auto flex max-w-full cursor-default flex-col items-center rounded-full"
      >
        {label}
      </button>
      <span
        id={noteId}
        className={
          'pointer-events-none absolute top-1/2 left-full z-20 ml-2.75 -translate-x-1 -translate-y-1/2 opacity-0 transition-[opacity,translate] duration-quick ease-exit ' +
          'group-hover/flag:translate-x-0 group-hover/flag:opacity-100 group-hover/flag:delay-tooltip group-hover/flag:duration-base group-hover/flag:ease-enter ' +
          'group-has-focus-visible/flag:translate-x-0 group-has-focus-visible/flag:opacity-100 group-has-focus-visible/flag:duration-base group-has-focus-visible/flag:ease-enter'
        }
      >
        <Tooltip position="left" label={note} />
      </span>
    </div>
  );
}
