import { useId, type ReactNode } from 'react';

import { SearchKeycap } from '@/features/routes/search/search-keycap';

interface StripToolProps {
  /** What the tool does, said in its tooltip and, for a screen reader, as its description. */
  what: string;
  /** Its key, a keycap each: "Ctrl", "Z". */
  keys?: readonly string[];
  /** The button itself, given the tooltip's id to be described by. */
  children: (tooltipId: string) => ReactNode;
}

/**
 * One button of the drawing's strip with its tooltip (the studio's Figma, D5): what it does and its key,
 * under the strip, or over it where the strip stands at the foot of a narrow map. On hover after
 * delay/tooltip, never on a touch screen, and at once on a keyboard's focus.
 */
export function StripTool({ what, keys = [], children }: StripToolProps) {
  const id = useId();
  return (
    <span data-strip-tool className="group/tool relative inline-flex min-w-0">
      {children(id)}
      <span
        id={id}
        role="tooltip"
        className={
          'pointer-events-none absolute bottom-full left-1/2 z-20 mb-3 flex w-max -translate-x-1/2 items-center gap-2 rounded-md bg-para-surface-inverse px-2 py-1.5 font-sn-pro text-sm/5 font-medium text-para-text-inverse opacity-0 transition-opacity duration-quick ease-exit md:top-full md:bottom-auto md:mt-3 md:mb-0 ' +
          'group-hover/tool:opacity-100 group-hover/tool:delay-tooltip group-hover/tool:duration-base group-hover/tool:ease-enter ' +
          'group-has-focus-visible/tool:opacity-100'
        }
      >
        {what}
        {keys.length > 0 && (
          <span className="flex gap-1">
            {keys.map((key) => (
              <SearchKeycap key={key} label={key} />
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
