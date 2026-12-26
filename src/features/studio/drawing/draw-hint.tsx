import { InformationIcon } from '@/shared/ui/route-icons';

interface DrawHintProps {
  /** What the picked tool's next click does (`toolHint`). */
  text: string;
}

/**
 * The line under the strip that says what the next click does (Figma 5448:3118 and 5448:7511).
 * Only words: a click on it reaches the map, and it steps aside while a tool's tooltip shows in its
 * place.
 */
export function DrawHint({ text }: DrawHintProps) {
  return (
    <p
      data-testid="draw-hint"
      className={
        'pointer-events-none flex h-10 max-w-full items-center gap-2.5 rounded-full bg-bg-fill-inverse pr-4.5 pl-3.5 font-sn-pro text-sm/5 font-medium whitespace-nowrap text-text-on-fill transition-opacity duration-quick ' +
        'group-has-[[data-strip-tool]_:focus-visible]/strip:opacity-0 group-has-[[data-strip-tool]:hover]/strip:opacity-0 group-has-[[data-strip-tool]:hover]/strip:delay-tooltip'
      }
    >
      <span aria-hidden className="size-5 shrink-0 *:size-full">
        <InformationIcon />
      </span>
      {text}
    </p>
  );
}
