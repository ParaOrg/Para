import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

/** The white card a map tool stands on, alone or with the one it belongs with. */
export const MAP_TOOL_CARD =
  'pointer-events-auto flex flex-col rounded-xl bg-para-surface-raised p-1 shadow-sm';

type MapToolProps = Omit<
  ComponentPropsWithRef<'button'>,
  'aria-describedby' | 'aria-label' | 'children' | 'className' | 'style' | 'title' | 'type'
> & {
  icon: ReactNode;
  /** With no words on it: what a screen reader says it does, and its tooltip unless `hint` is given. */
  label: string;
  /** Its tooltip, where that says more than the label. */
  hint?: string;
  /** The tooltip stands without being pointed at: what it says is happening now. */
  isHintHeld?: boolean;
  /** The way its icon points, degrees from up. */
  turn?: number | null;
  /** What it does is on, or what it opens is open: filled violet. */
  isOn?: boolean;
};

/**
 * One of the map's own tools (Figma 66:5179): an icon, 40 across on a computer and 44 under a
 * finger, on a card of its own (MAP_TOOL_CARD). Its tooltip stands at its left, on hover after
 * delay/tooltip, never on a touch screen, and at once on a keyboard's focus.
 */
export function MapTool({
  icon,
  label,
  hint = label,
  isHintHeld = false,
  isOn = false,
  turn = null,
  ...button
}: MapToolProps) {
  const hintId = useId();
  return (
    <span className="group/map-tool relative flex">
      <button
        {...button}
        type="button"
        aria-label={label}
        aria-describedby={hint === label ? undefined : hintId}
        className={cn(
          'grid size-11 place-items-center rounded-lg outline-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus lg:size-10',
          isOn
            ? 'bg-para-action-primary text-para-icon-on-action hover:bg-para-action-primary-hover active:bg-para-action-primary-pressed'
            : 'text-para-icon-primary enabled:not-aria-disabled:hover:bg-para-surface-hover enabled:not-aria-disabled:active:bg-para-surface-pressed disabled:text-para-icon-disabled aria-disabled:text-para-icon-disabled',
        )}
      >
        <span
          aria-hidden
          className="size-5 transition-[rotate] duration-base *:size-full motion-reduce:transition-none"
          style={turn === null ? undefined : { rotate: `${turn}deg` }}
        >
          {icon}
        </span>
      </button>
      <span
        id={hintId}
        role="tooltip"
        className={cn(
          'pointer-events-none absolute top-1/2 right-full mr-3 w-max -translate-y-1/2 rounded-lg bg-para-surface-inverse font-sn-pro text-sm/5 text-para-text-inverse transition-opacity duration-quick ease-exit',
          isHintHeld
            ? 'opacity-100'
            : 'opacity-0 group-hover/map-tool:opacity-100 group-hover/map-tool:delay-tooltip group-hover/map-tool:duration-base group-hover/map-tool:ease-enter group-has-focus-visible/map-tool:opacity-100',
        )}
      >
        {hint}
      </span>
    </span>
  );
}
