import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { SWITCH_LABELS, SWITCH_OPTIONS, type SwitchOption } from './studio-map';
import { StudioViewIcon } from './studio-view-icon';
import { SEGMENTS, segmentClasses } from '../common/segment-look';

interface MapSwitchProps {
  /** The map shown, or the OSM routes page while it covers the map. */
  value: SwitchOption;
  /** An option chosen: whoever shows the switch makes the move (useStudioMap, the workshop's bar). */
  onChange: (next: SwitchOption) => void;
}

interface OptionLabelProps {
  label: string;
}

/**
 * An option's words, as wide as they are in semibold whatever weight they wear, so the switch keeps
 * its width and its place as the current option moves. The semibold width is held by a zero-height
 * pseudo-element reading the words from an attribute, so they are in the page, and read out, once.
 */
function OptionLabel({ label }: OptionLabelProps) {
  return (
    <span
      data-label={label}
      className="flex flex-col after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)]"
    >
      {label}
    </span>
  );
}

/**
 * The studio's map switch, in the Studio bar on a computer (StudioViewSwitch, Figma 5245:2722):
 * Contributors, Playground, Public and OSM routes. One radio group, so Tab reaches it once and
 * the arrow keys move across all four. The three maps change what the map shows; OSM routes opens
 * the page under the bar (studio-view.ts). The switch only says what was chosen; it moves nothing
 * itself. The current option is lifted onto white and is the only one in semibold: a shape and
 * a weight, so it needs no check. A hover only darkens an option's words, so it never looks
 * current. On a phone the bar shows ViewsMenu in its place.
 */
export function MapSwitch({ value, onChange }: MapSwitchProps) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label="Studio view" className={cn('items-center', SEGMENTS)}>
      {SWITCH_OPTIONS.map((option) => {
        const isCurrent = option === value;
        return (
          <label key={option} className={cn('gap-1 px-2', segmentClasses(isCurrent))}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={isCurrent}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            <StudioViewIcon option={option} />
            <OptionLabel label={SWITCH_LABELS[option]} />
          </label>
        );
      })}
    </div>
  );
}
