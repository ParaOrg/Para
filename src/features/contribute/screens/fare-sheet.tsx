import { useId, useRef, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextField } from '@/design-system/primitives/text-field';

import { fareFieldValue, fareFromText, fareTyped } from './fare-text';
import { Sheet, SheetHeader } from '../common/sheet';

interface FareSheetProps {
  /** The fare as typed so far; empty for none. */
  typed: string;
  onChange: (typed: string) => void;
  onClose: () => void;
}

/**
 * What the ride cost (3c, 5449:8097). A fare it cannot read is said under the field on Done, and
 * from the start when the sheet opens on one: closed another way, it stays as typed.
 */
export function FareSheet({ typed, onChange, onClose }: FareSheetProps) {
  const ids = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const { error } = fareFromText(typed);
  const [isChecked, setIsChecked] = useState(error !== undefined);

  const handleDone = () => {
    if (error) {
      setIsChecked(true);
      fieldRef.current?.focus();
      return;
    }
    onClose();
  };

  return (
    <Sheet labelledBy={`${ids}-title`} onClose={onClose} initialFocusRef={fieldRef}>
      <SheetHeader id={`${ids}-title`} title="Fare" onClose={onClose} />
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          handleDone();
        }}
      >
        <div className="flex flex-col gap-2">
          <TextField
            ref={fieldRef}
            label="What you paid, in pesos"
            inputMode="decimal"
            autoComplete="off"
            maxLength={10}
            value={fareFieldValue(typed)}
            error={isChecked ? error : undefined}
            aria-describedby={`${ids}-hint`}
            onChange={(event) => onChange(fareTyped(event.target.value))}
          />
          <p id={`${ids}-hint`} className="text-sm/5 text-content-tertiary">
            ₱0 if the ride was free.
          </p>
        </div>
        <div className="flex *:flex-1">
          <Button variant="primary" size="large" type="submit" label="Done" />
        </div>
      </form>
    </Sheet>
  );
}
