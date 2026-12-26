import { useId } from 'react';

import type { HotspotKind } from '@/features/routes/model/hotspots';

interface KindOption {
  kind: HotspotKind;
  label: string;
}

const KINDS: KindOption[] = [
  { kind: 'terminal', label: 'Terminal' },
  { kind: 'hintuan', label: 'Hintuan' },
];

interface NewPlaceKindFieldProps {
  value: HotspotKind;
  onChange: (kind: HotspotKind) => void;
}

/** What a new place is: a terminal or a hintuan. */
export function NewPlaceKindField({ value, onChange }: NewPlaceKindFieldProps) {
  const name = useId();
  return (
    <fieldset className="mt-3">
      <legend className="text-xs font-medium text-para-text-primary">Kind</legend>
      <div className="mt-1 flex gap-4">
        {KINDS.map(({ kind, label }) => (
          <label key={kind} className="flex items-center gap-1.5 text-sm text-para-text-primary">
            <input
              type="radio"
              name={name}
              className="size-4 accent-para-action-primary"
              checked={value === kind}
              onChange={() => onChange(kind)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
