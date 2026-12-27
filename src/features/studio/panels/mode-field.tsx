import { useId } from 'react';

import { SelectField } from '@/design-system/primitives/select-field';
import { lineOfMode } from '@/features/routes/model/busway';
import { isLineMode, type TransportMode } from '@/features/routes/model/routes';
import { cn } from '@/shared/utils/cn';

import { modeChoices } from './mode-choices';

interface ModeFieldProps {
  /** Null while none is chosen: the field asks for one. */
  mode: TransportMode | null;
  /**
   * The route's facts belong to the route: locked for a return trip and a retried new route, and
   * a saved line's mode for good.
   */
  isLocked: boolean;
  onChange: (mode: TransportMode) => void;
  /** Under the field: where its mode came from. */
  hint?: string;
}

/** What rides the route: its mode, in the studio's words. */
export function ModeField({ mode, isLocked, onChange, hint }: ModeFieldProps) {
  const hintId = useId();
  // A line stays one: its mode decides which hintuans both directions stop at, and a save re-links
  // only the direction saved (servedBy). A train or the ferry is imported a line; the Carousel,
  // drawn here, is locked once saved (isLocked). What else is offered is modeChoices'.
  const choices = modeChoices(mode);
  const handleChange = (value: string) => {
    const picked = choices.find((m) => m.value === value);
    if (picked) onChange(picked.value);
  };
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5',
        mode === null && '[&_select]:text-para-text-secondary',
      )}
    >
      <SelectField
        label="Vehicle"
        disabled={isLocked || (mode !== null && isLineMode(mode) && lineOfMode(mode) === null)}
        value={mode ?? ''}
        aria-describedby={hint ? hintId : undefined}
        onChange={(e) => handleChange(e.target.value)}
      >
        {mode === null && (
          <option value="" disabled hidden>
            Choose one
          </option>
        )}
        {choices.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </SelectField>
      {hint && (
        <p id={hintId} className="text-xs/4 font-medium text-para-text-secondary">
          {hint}
        </p>
      )}
    </div>
  );
}
