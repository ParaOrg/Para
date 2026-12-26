import { InformationIcon } from '@/shared/ui/route-icons';

import { STRIP_NOTE } from './draw-toolbar-look';

interface DrawHintProps {
  /** What the picked tool's next click does (`toolHint`). */
  text: string;
}

/**
 * The line beside the strip that says what the next click does (the studio's Figma, D1). Only
 * words: a click on it reaches the map, and it steps aside while a tool's tooltip shows in its place.
 */
export function DrawHint({ text }: DrawHintProps) {
  return (
    <p
      data-testid="draw-hint"
      className={
        STRIP_NOTE +
        ' pointer-events-none transition-opacity duration-quick ' +
        'group-has-[[data-strip-tool]_:focus-visible]/strip:opacity-0 group-has-[[data-strip-tool]:hover]/strip:opacity-0 group-has-[[data-strip-tool]:hover]/strip:delay-tooltip'
      }
    >
      <span aria-hidden className="size-4.5 shrink-0 *:size-full">
        <InformationIcon />
      </span>
      {text}
    </p>
  );
}
