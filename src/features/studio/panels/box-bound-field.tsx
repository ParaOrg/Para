import { useId } from 'react';

import type { Bound } from '@/features/routes/geo/box-bound';
import { cn } from '@/shared/utils/cn';

import { BoundResult } from './bound-result';
import { BOUND_HEADING, BOUND_HINT, boundStatus } from './bound-words';
import type { BoundPreview } from '../data/bound-preview';
import { CheckIcon } from '../osm-routes/osm-table-icons';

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
 * Which way a hintuan's box serves (Figma 5422:3363), who skips it then, and what looks wrong. The
 * warnings only say: none blocks a save. Native radios, so Tab reaches the choice once and the
 * arrows move along it; the one chosen has a check and a thicker edge, not its colour alone. What
 * the bound does is read out in counts (boundStatus), and drawn outside the live region.
 */
export function BoxBoundField({ bound, onChange, preview, place }: BoxBoundFieldProps) {
  const name = useId();
  const hintId = useId();
  return (
    <section data-testid="box-bound" className="relative">
      <fieldset aria-describedby={hintId} className="min-w-0">
        <legend className="text-base-lower/6 font-semibold text-text-primary">
          {BOUND_HEADING}
        </legend>
        <p id={hintId} className="mt-0.5 text-xs/4 text-text-tertiary">
          {BOUND_HINT}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {CHOICES.map((choice) => (
            <BoundChoice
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

interface BoundChoiceProps {
  name: string;
  label: string;
  isChosen: boolean;
  onChoose: () => void;
}

/** One choice's pill. Its edge is drawn inwards as it thickens, so its height, and the rows under it, never move. */
function BoundChoice({ name, label, isChosen, onChoose }: BoundChoiceProps) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer items-center gap-1.5 rounded-full border py-2 pr-3.5 text-sm/5 has-focus-visible:ring-2 has-focus-visible:ring-para-border-focus has-focus-visible:ring-offset-2',
        isChosen
          ? 'border-brand-surface bg-brand-surface-pale pl-2.5 font-semibold text-brand-surface inset-ring inset-ring-brand-surface'
          : 'border-stroke-quaternary bg-bg-surface pl-3.5 text-text-primary',
      )}
    >
      <input type="radio" name={name} checked={isChosen} onChange={onChoose} className="sr-only" />
      {isChosen && (
        <span aria-hidden className="size-4 shrink-0 *:size-full">
          <CheckIcon />
        </span>
      )}
      {label}
    </label>
  );
}
