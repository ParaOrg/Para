import { useId } from 'react';

import type { Bound } from '@/features/routes/geo/box-bound';
import { cn } from '@/shared/utils/cn';

import { lostWords, unclearWords, unusedWords } from './bound-words';
import { PanelWarning } from './panel-warning';
import { SkippedDirections } from './skipped-directions';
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
  /** What the bound does (boundPreview); null with none chosen, and until the lines near the box are read. */
  preview: BoundPreview | null;
  /** The place the box is of, as typed; blank until it is named. */
  place: string;
}

/**
 * Which way a hintuan's box serves (Figma 5422:3363), who skips it then, and what looks wrong. The
 * warnings only say: none blocks a save. Native radios, so Tab reaches the choice once and the
 * arrows move along it; the one chosen has a check and a thicker edge, not its colour alone.
 */
export function BoxBoundField({ bound, onChange, preview, place }: BoxBoundFieldProps) {
  const name = useId();
  const hintId = useId();
  return (
    <section data-testid="box-bound">
      <fieldset aria-describedby={hintId} className="min-w-0">
        <legend className="text-base-lower/6 font-semibold text-text-primary">
          Which way it serves
        </legend>
        <p id={hintId} className="mt-0.5 text-xs/4 text-text-tertiary">
          Lines going the other way skip this box.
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
      <div role="status" className="flex flex-col gap-2.5 not-empty:mt-2.5">
        {bound && preview && (
          <>
            <SkippedDirections directions={preview.skipped} />
            {preview.lost.length > 0 && (
              <PanelWarning text={lostWords(preview.lost.length, place)} />
            )}
            {preview.isUnused && <PanelWarning text={unusedWords(bound)} />}
            {preview.unclear.map((v) => (
              <PanelWarning key={v.id} text={unclearWords(v)} />
            ))}
          </>
        )}
      </div>
    </section>
  );
}

interface BoundChoiceProps {
  name: string;
  label: string;
  isChosen: boolean;
  onChoose: () => void;
}

function BoundChoice({ name, label, isChosen, onChoose }: BoundChoiceProps) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer items-center gap-1.5 rounded-full py-2 pr-3.5 text-sm/5 has-focus-visible:ring-2 has-focus-visible:ring-brand-surface has-focus-visible:ring-offset-2',
        isChosen
          ? 'border-2 border-brand-surface bg-brand-surface-pale pl-2.5 font-semibold text-brand-surface'
          : 'border border-stroke-quaternary bg-bg-surface pl-3.5 text-text-primary',
      )}
    >
      <input type="radio" name={name} checked={isChosen} onChange={onChoose} className="sr-only" />
      {isChosen && <CheckIcon />}
      {label}
    </label>
  );
}

/** check (5422:3372): Figma's own path, 16 square. */
function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden className="size-4 shrink-0">
      <path d="M12.6642 3.86995C12.9169 3.60661 13.3353 3.59803 13.5988 3.85059C13.8621 4.10323 13.8707 4.52167 13.6181 4.78514L7.31292 11.3636C7.0812 11.6054 6.86162 11.8357 6.65809 11.9977C6.44056 12.1708 6.16016 12.3333 5.79669 12.3333C5.43321 12.3333 5.15281 12.1708 4.93529 11.9977C4.73176 11.8357 4.51288 11.6046 4.28117 11.3629L2.38193 9.38191C2.12933 9.11839 2.13781 8.69998 2.40129 8.44735C2.66483 8.19473 3.08323 8.20389 3.33585 8.46743L5.23509 10.4484C5.49301 10.7175 5.64134 10.87 5.75867 10.9634C5.77292 10.9747 5.78645 10.9819 5.79669 10.9892C5.80692 10.9819 5.82045 10.9747 5.8347 10.9634C5.95205 10.87 6.10035 10.7175 6.35828 10.4484L12.6642 3.86995Z" />
    </svg>
  );
}
