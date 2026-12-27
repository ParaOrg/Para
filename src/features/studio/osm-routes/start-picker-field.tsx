import { useEffect, useId, useRef } from 'react';

import { SearchBox } from './search-box';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

interface StartPickerFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (query: string) => void;
  /** As the picker opens, from a menu whose button may be gone; not as its list comes back. */
  takesFocus: boolean;
}

/** A picker's search, its label over it (Figma 72:788). */
export function StartPickerField({ label, takesFocus, ...box }: StartPickerFieldProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const isPhone = useIsPhoneScreen();
  // A phone's keyboard would cover the panel: there the panel has the focus.
  const isFocusedFirst = useRef(takesFocus && !isPhone);
  useEffect(() => {
    if (isFocusedFirst.current) ref.current?.focus();
  }, []);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm/5 font-medium text-para-text-primary">
        {label}
      </label>
      <SearchBox ref={ref} id={id} {...box} />
    </div>
  );
}
