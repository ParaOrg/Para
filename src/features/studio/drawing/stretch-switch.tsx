import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import type { StretchMode } from './point-card-words';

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

/** How a stretch of the line runs, along the streets or straight, as a two-way switch (5448:3365). */
export function StretchSwitch({ label, mode, onChange, testId }: StretchSwitchProps) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm/5 font-medium text-text-secondary">
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        data-testid={testId}
        className="flex rounded-full border border-border-secondary p-0.5"
      >
        {MODES.map((option) => {
          const isOn = option.mode === mode;
          return (
            <button
              key={option.mode}
              type="button"
              aria-pressed={isOn}
              onClick={isOn ? undefined : () => onChange(option.mode)}
              className={cn(
                'h-7.5 flex-1 rounded-full text-sm/5',
                isOn
                  ? 'bg-parabrand-100 font-semibold text-parabrand-11'
                  : 'font-medium text-text-secondary hover:bg-bg-fill-secondary',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
