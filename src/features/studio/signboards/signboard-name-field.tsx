import { useId } from 'react';

import { FieldError } from '@/design-system/primitives/field-error';
import { cn } from '@/shared/utils/cn';

interface SignboardNameFieldProps {
  value: string;
  error: string | null;
  onChange: (name: string) => void;
}

/** The database's own limit on a signboard's name. */
const LONGEST_NAME = 80;

/** A signboard's name, in the outlined box Figma draws this form's two fields in (5485:10417). */
export function SignboardNameField({ value, error, onChange }: SignboardNameFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className="text-sm/5 font-semibold text-text-primary">
        Name
      </label>
      <input
        id={id}
        type="text"
        required
        maxLength={LONGEST_NAME}
        autoComplete="off"
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'w-full rounded-xl border bg-para-surface-default px-3 py-2.5 text-base/5 text-para-text-primary outline-none focus:inset-ring lg:text-sm/5',
          'focus:border-para-border-focus focus:inset-ring-para-border-focus',
          error
            ? 'border-studio-border-danger inset-ring inset-ring-studio-border-danger'
            : 'border-para-border-control',
        )}
      />
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}
