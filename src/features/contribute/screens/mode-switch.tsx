import { cn } from '@/shared/utils/cn';

import { MODE_LABEL } from '../common/mode-label';
import { RecordingIcon } from '../common/recording-icon';
import type { Mode } from '../recorder/recording-rules';

const MODES: readonly Mode[] = ['walk', 'ride'];

const ICON = { walk: 'walk', ride: 'jeep' } as const satisfies Record<Mode, string>;

// Blue and green are Figma's deprecated card colours, taken from Tailwind directly as the status
// dot takes them (recording-card.tsx).
const ON = {
  walk: 'bg-blue-700 text-content-inverse',
  ride: 'bg-green-700 text-content-inverse',
} satisfies Record<Mode, string>;

interface ModeSwitchProps {
  /** The mode the recording is on: its half is filled in. */
  mode: Mode;
  onSwitch: () => void;
}

/**
 * Figma's ModeSwitch (5469:32425, 5469:32424): Lakad or Sakay, by their icons, the one the
 * recording is on filled in. A tap on the mode already on changes nothing.
 */
export function ModeSwitch({ mode, onSwitch }: ModeSwitchProps) {
  return (
    <div
      role="group"
      aria-label="Lakad or Sakay"
      className="flex rounded-full bg-surface-tertiary p-1 shadow-special-button-rest"
    >
      {MODES.map((each) => {
        const isOn = each === mode;
        return (
          <button
            key={each}
            type="button"
            aria-label={MODE_LABEL[each]}
            aria-pressed={isOn}
            onClick={isOn ? undefined : onSwitch}
            className={cn('rounded-full px-4 py-2.5', isOn ? ON[each] : 'text-content-primary')}
          >
            <RecordingIcon name={ICON[each]} className="size-5" />
          </button>
        );
      })}
    </div>
  );
}
