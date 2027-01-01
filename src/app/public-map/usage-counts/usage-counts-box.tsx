import { useId } from 'react';

import { Switch } from '@/design-system/primitives/switch';
import { ChevronDownIcon } from '@/shared/ui/route-icons';

import type { UsageChoice } from './usage-choice';

interface UsageCountsBoxProps {
  choice: UsageChoice;
  /** The switch or its words pressed. Never while the browser refuses for the commuter. */
  onChoose: (choice: 'on' | 'off') => void;
  /** Where the privacy policy is. Without it, no row leads there. */
  privacyHref?: string;
}

const WHAT_IT_COUNTS =
  'How often Para is used and where it falls short. Never your location, your routes or what you type.';
const BROWSER_REFUSES = 'Your browser asks sites not to track you, so Para counts nothing.';

/**
 * The switch for the anonymous usage counts (Figma UsageCounts, 5540:2736), in the Map Data Source
 * sheet under "What's new in Para". Its words are its label, so a tap on them flips it too; a screen
 * reader names it by the first line and reads the second after it. Where the browser asks sites not
 * to track, the switch rests off and faded, and the second line says why.
 */
export function UsageCountsBox({ choice, onChoose, privacyHref }: UsageCountsBoxProps) {
  const switchId = useId();
  const nameId = useId();
  const detailId = useId();
  const isOn = choice === 'on';
  const isRefused = choice === 'refused';
  return (
    <div className="flex flex-col rounded-2xl bg-bg-fill-secondary font-sn-pro text-text-primary">
      <div className="flex items-center gap-3 p-3">
        <label htmlFor={switchId} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span id={nameId} className="text-base-lower font-bold">
            Share anonymous usage counts
          </span>
          <span id={detailId} className="text-sm/5 text-text-secondary">
            {isRefused ? BROWSER_REFUSES : WHAT_IT_COUNTS}
          </span>
        </label>
        <Switch
          id={switchId}
          state={isOn ? 'on' : 'rest'}
          labelledBy={nameId}
          aria-describedby={detailId}
          disabled={isRefused}
          onClick={() => onChoose(isOn ? 'off' : 'on')}
        />
      </div>
      {privacyHref && (
        <a href={privacyHref} className="flex items-center gap-2 p-3 text-sm/5 font-medium">
          <span className="min-w-0 flex-1">Privacy policy</span>
          {/* Figma's chevron-right: the sprite's chevron-down turned, as in the row above. */}
          <span aria-hidden className="size-5 shrink-0 -rotate-90 text-content-primary *:size-full">
            <ChevronDownIcon />
          </span>
        </a>
      )}
    </div>
  );
}
