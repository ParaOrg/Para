import type { ReactNode } from 'react';

import { InformationIcon } from '@/shared/ui/route-icons';

import { STRIP_NOTE } from './draw-toolbar-look';

interface DrawHintProps {
  /** What the picked tool's next click does (`toolHint`), or how the drawing is going. */
  text: string;
  /** The sign before it, when it is not only news. */
  sign?: ReactNode;
}

/**
 * The line beside the strip that says what the next click does (the studio's Figma, D1). Only
 * words: a click on it reaches the map, and it steps aside while a tool's tooltip shows in its
 * place. A finger opens no tooltip and leaves its last tool hovered, so there the line stays.
 */
export function DrawHint({ text, sign = <InformationIcon /> }: DrawHintProps) {
  return (
    <p
      data-testid="draw-hint"
      className={
        STRIP_NOTE +
        ' pointer-events-none transition-opacity duration-quick ' +
        'group-has-[[data-strip-tool]_:focus-visible]/strip:opacity-0 [@media(hover:hover)]:group-has-[[data-strip-tool]:hover]/strip:opacity-0 [@media(hover:hover)]:group-has-[[data-strip-tool]:hover]/strip:delay-tooltip'
      }
    >
      <span aria-hidden className="size-4.5 shrink-0 *:size-full">
        {sign}
      </span>
      {text}
    </p>
  );
}
