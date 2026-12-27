import { useId, useState } from 'react';

import { FieldError } from '@/design-system/primitives/field-error';
import { cn } from '@/shared/utils/cn';

interface SignboardNameFieldProps {
  value: string;
  error: string | null;
  onChange: (name: string) => void;
}

/** The database's own limit on a signboard's name. */
const LONGEST_NAME = 80;

/**
 * A signboard's name (Figma 69:1312), and how many of its 80 letters are used (69:1615). The count
 * comes as the field is first used and stays, so nothing under it moves as a press leaves it.
 */
export function SignboardNameField({ value, error, onChange }: SignboardNameFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const [isUsed, setIsUsed] = useState(false);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className="text-sm/5 font-medium text-para-text-primary">
        Name
      </label>
      <input
        id={id}
        type="text"
        required
        maxLength={LONGEST_NAME}
        autoComplete="off"
        aria-invalid={error !== null}
        aria-describedby={error || isUsed ? noteId : undefined}
        value={value}
        onFocus={() => setIsUsed(true)}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'h-12 w-full rounded-xl border bg-para-surface-default px-3 text-base/6 font-medium text-para-text-primary outline-none focus:inset-ring @wide:h-11',
          'focus:border-para-border-focus focus:inset-ring-para-border-focus',
          error
            ? 'border-studio-border-danger inset-ring inset-ring-studio-border-danger'
            : 'border-para-border-control',
        )}
      />
      {error && <FieldError id={noteId} message={error} />}
      {!error && isUsed && (
        <p id={noteId} className="text-sm/5 text-para-text-secondary">
          {value.length} of {LONGEST_NAME} letters
        </p>
      )}
    </div>
  );
}
