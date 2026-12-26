import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { SettingsSection } from './settings-section';
import { SettingsSelect } from './settings-select';
import {
  changeDrawingDefaults,
  useDrawingDefaults,
  type NewRouteLine,
} from '../common/drawing-defaults';
import { SEGMENTS, segmentClasses } from '../common/segment-look';
import { modeChoices } from '../panels/mode-choices';

const LINES: readonly { value: NewRouteLine; label: string }[] = [
  { value: 'streets', label: 'Follow streets' },
  { value: 'straight', label: 'Straight line' },
];

interface DrawingSettingsProps {
  /** A choice was made, and whether this device keeps it. */
  onSaved: (isKept: boolean) => void;
}

/** Settings' Drawing: what a new route begins with. Every route can still be drawn either way. */
export function DrawingSettings({ onSaved }: DrawingSettingsProps) {
  const { line, mode } = useDrawingDefaults();
  const name = useId();
  return (
    <SettingsSection title="Drawing">
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-base/6 font-medium text-para-text-primary">
          New routes start with
        </legend>
        <div className={SEGMENTS}>
          {LINES.map(({ value, label }) => (
            <label key={value} className={cn('flex-1 px-2', segmentClasses(value === line))}>
              <input
                type="radio"
                name={name}
                checked={value === line}
                onChange={() => onSaved(changeDrawingDefaults({ line: value }))}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <SettingsSelect
        title="Vehicle for new routes"
        value={mode}
        options={modeChoices(mode)}
        onChange={(picked) => onSaved(changeDrawingDefaults({ mode: picked }))}
      />
    </SettingsSection>
  );
}
