import { useId } from 'react';

import type { Bound } from '@/features/routes/geo/box-bound';

import { BoundResult } from './bound-result';
import { BOUND_HEADING, BOUND_HINT, boundStatus } from './bound-words';
import { ChipRadio } from '../common/chip-radio';
import type { BoundPreview } from '../data/bound-preview';

const CHOICES: readonly { bound: Bound | null; label: string }[] = [
  { bound: null, label: 'None' },
  { bound: 'Northbound', label: 'Northbound' },
  { bound: 'Southbound', label: 'Southbound' },
  { bound: 'Eastbound', label: 'Eastbound' },
  { bound: 'Westbound', label: 'Westbound' },
];

interface BoxBoundFieldProps {
  /** The one way the box serves; null for every way. */
  bound: Bound | null;
  onChange: (bound: Bound | null) => void;
  /** What the bound does (boundPreview); null with none chosen, and until there is an outline and the lines near it are read. */
  preview: BoundPreview | null;
  /** The place the box is of, as typed; blank until it is named. */
  place: string;
}

/**
 * Which way a hintuan's box serves (the studio's Figma, G3), who skips it then, and what looks wrong. The
 * warnings only say: none blocks a save. Native radios, so Tab reaches the choice once and the
 * arrows move along it. What
 * the bound does is read out in counts (boundStatus), and drawn outside the live region.
 */
export function BoxBoundField({ bound, onChange, preview, place }: BoxBoundFieldProps) {
  const name = useId();
  const hintId = useId();
  return (
    <section data-testid="box-bound" className="relative">
      <fieldset aria-describedby={hintId} className="min-w-0">
        <legend className="text-sm/5 font-bold">{BOUND_HEADING}</legend>
        <p id={hintId} className="mt-2 text-sm/5 text-para-text-secondary">
          {BOUND_HINT}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {CHOICES.map((choice) => (
            <ChipRadio
              key={choice.label}
              name={name}
              label={choice.label}
              isChosen={choice.bound === bound}
              onChoose={() => onChange(choice.bound)}
            />
          ))}
        </div>
      </fieldset>
      <p role="status" className="sr-only">
        {boundStatus(bound, preview)}
      </p>
      {bound && preview && <BoundResult bound={bound} preview={preview} place={place} />}
    </section>
  );
}
