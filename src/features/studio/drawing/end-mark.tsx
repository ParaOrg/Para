import { Tooltip } from '@/design-system/primitives/tooltip';
import { cn } from '@/shared/utils/cn';

import { useToggletip } from './use-toggletip';

export type EndMarkKind = 'start' | 'end';

interface EndMarkProps {
  kind: EndMarkKind;
  /** The end's place; '' for none yet, and the mark has only its letter. */
  name: string;
  /** Why the name is only a guess: the name is then a toggletip that shows it. */
  note?: string | null;
}

const LETTER = { start: 'A', end: 'B' } satisfies Record<EndMarkKind, string>;
const WORD = { start: 'Start', end: 'End' } satisfies Record<EndMarkKind, string>;
const COLOUR = {
  start: 'bg-direction-start-fill',
  end: 'bg-orange-10',
} satisfies Record<EndMarkKind, string>;

/** The name under the mark, read over any map: a white rim round its letters. */
const NAME =
  'max-w-40 truncate px-1 font-sn-pro text-xs/4 font-semibold text-para-text-primary [paint-order:stroke_fill] [-webkit-text-stroke:3px_var(--color-white)]';

/**
 * The note's bubble, to the name's right: the gap is padding, so the pointer can cross to it.
 * Its pointer-events change with the fade (`transition-discrete`), so while the hover waits
 * delay/tooltip the unseen bubble takes no press meant for the map.
 */
const BUBBLE =
  'absolute top-1/2 left-full z-20 -translate-y-1/2 pl-2.75 transition-[opacity,translate,pointer-events] transition-discrete ';
const BUBBLE_SHOWN = 'pointer-events-auto translate-x-0 opacity-100 duration-base ease-enter';
const BUBBLE_HIDDEN = 'pointer-events-none -translate-x-1 opacity-0 duration-quick ease-exit';

/**
 * An end of a route being drawn, on its point (Figma 5448:3365): A in green where it starts, B in
 * orange where it ends, as the points list has them, with its place's name under it. The mark
 * takes no press, so the point beneath it is still selected and dragged.
 *
 * A name with a note is a toggletip (useToggletip): a button that shows the note in a Tooltip to
 * its right on hover or a press, and says it in a live region when pressed.
 */
export function EndMark({ kind, name, note = null }: EndMarkProps) {
  return (
    <div data-part="mark" className="pointer-events-none relative size-7">
      <span
        className={cn(
          'flex size-full items-center justify-center rounded-full border-[2.5px] border-white font-sn-pro text-sm/none font-bold text-para-text-inverse shadow-sm',
          COLOUR[kind],
        )}
      >
        {LETTER[kind]}
      </span>
      <div className="absolute top-full left-1/2 mt-0.5 w-max -translate-x-1/2">
        {note ? (
          <LikelyName label={`${WORD[kind]}${name ? `: ${name}` : ''}`} name={name} note={note} />
        ) : (
          name && (
            <p data-part="name" className={NAME}>
              {name}
            </p>
          )
        )}
      </div>
    </div>
  );
}

interface LikelyNameProps {
  /** Which end, and its name: what the button is called. */
  label: string;
  name: string;
  note: string;
}

function LikelyName({ label, name, note }: LikelyNameProps) {
  const { rootRef, rootProps, buttonProps, isOpen, isShown, isByPointer } = useToggletip();
  return (
    <div ref={rootRef} {...rootProps} className="relative flex">
      <button
        type="button"
        aria-label={`${label}, about this end`}
        {...buttonProps}
        className={cn('pointer-events-auto cursor-pointer rounded-md', NAME)}
      >
        {name || 'About this end'}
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
