import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import type { StretchMode } from './point-card-words';
import { SEGMENTS, segmentClasses } from '../common/segment-look';

interface StretchSwitchProps {
  /** Which stretch, or stretches: "Stretch from point 4". */
  label: string;
  /** How they run now; null when some follow the streets and some go straight. */
  mode: StretchMode | null;
  onChange: (mode: StretchMode) => void;
  testId?: string;
}

const MODES: { mode: StretchMode; label: string }[] = [
  { mode: 'snapped', label: 'Follow streets' },
  { mode: 'freehand', label: 'Straight line' },
];

/** How a stretch of the line runs, along the streets or straight, as a two-way switch (the studio's Figma, D3). */
export function StretchSwitch({ label, mode, onChange, testId }: StretchSwitchProps) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm/5 text-para-text-secondary">
        {label}
      </span>
      <div role="group" aria-labelledby={labelId} data-testid={testId} className={SEGMENTS}>
        {MODES.map((option) => {
          const isOn = option.mode === mode;
          return (
            <button
              key={option.mode}
              type="button"
              aria-pressed={isOn}
              onClick={isOn ? undefined : () => onChange(option.mode)}
              className={cn('flex-1', segmentClasses(isOn))}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
