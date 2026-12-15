import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { SWITCH_LABELS, SWITCH_OPTIONS, type SwitchOption } from './studio-map';
import { StudioViewIcon } from './studio-view-icon';

interface MapSwitchProps {
  /** The map shown, or the OSM routes page while it covers the map. */
  value: SwitchOption;
  /** An option chosen: whoever shows the switch makes the move (useStudioMap, the workshop's bar). */
  onChange: (next: SwitchOption) => void;
}

const OPTION =
  'flex cursor-pointer items-center gap-1 rounded-full px-2 py-1.5 font-sn-pro text-sm/5 font-medium whitespace-nowrap has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-content-primary';

/**
 * The studio's map switch, in the Studio bar on a computer (StudioViewSwitch, Figma 5245:2722):
 * Contributors, Playground, Public and OSM routes. One radio group, so Tab reaches it once and
 * the arrow keys move across all four. The three maps change what the map shows; OSM routes opens
 * the page under the bar (studio-view.ts). The switch only says what was chosen; it moves nothing
 * itself. The current option wears the owner's Active look, Brand/surface-pale with its words in
 * Brand/surface: a pill's shape as well as a colour, so it needs no check. On a phone the bar
 * shows ViewsMenu in its place.
 */
export function MapSwitch({ value, onChange }: MapSwitchProps) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Studio view"
      className="flex items-center rounded-full border-0-6 border-border-primary bg-surface p-1"
    >
      {SWITCH_OPTIONS.map((option) => {
        const isCurrent = option === value;
        return (
          <label
            key={option}
            className={cn(
              OPTION,
              isCurrent
                ? 'bg-brand-surface-pale text-brand-surface'
                : 'text-content-primary hover:bg-surface-secondary',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={isCurrent}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            <StudioViewIcon option={option} />
            {SWITCH_LABELS[option]}
          </label>
        );
      })}
    </div>
  );
}
