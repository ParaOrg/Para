import { useState, type KeyboardEvent } from 'react';

import { TextField } from '@/design-system/primitives/text-field';

import { exactKilometres, exactKm } from './contribution-format';
import {
  metresAfterKey,
  MIN_PART_M,
  withEnd,
  type PartEnd,
  type PartRange,
} from '../strip/part-range';

const FIELDS = [
  { end: 'from', label: 'From (km)' },
  { end: 'to', label: 'To (km)' },
] as const satisfies readonly { end: PartEnd; label: string }[];

/** Digits, and a point or a comma before the rest. */
const NUMBER = /^\d+([.,]\d*)?$/;

const metresTyped = (text: string): number | null =>
  NUMBER.test(text.trim()) ? Number(text.trim().replace(',', '.')) * 1000 : null;

interface PartFieldsProps {
  part: PartRange;
  totalM: number;
  onMove: (end: PartEnd, metres: number) => void;
}

/**
 * Where the part starts and ends, typed in kilometres along the ride. What is typed counts once the
 * field is left, or at Enter; the up and down arrows move the end as they do on its handle.
 */
export function PartFields({ part, totalM, onMove }: PartFieldsProps) {
  const [typed, setTyped] = useState<{ end: PartEnd; text: string } | null>(null);
  const [problem, setProblem] = useState<PartEnd | null>(null);
  const [moved, setMoved] = useState('');
  const metresOf = (end: PartEnd) => (end === 'from' ? part.fromM : part.toM);

  const settle = () => {
    if (!typed) return;
    const { end, text } = typed;
    const asked = metresTyped(text);
    setProblem(asked === null ? end : null);
    if (asked === null) return;
    const after = withEnd(part, end, asked, totalM);
    const at = end === 'from' ? after.fromM : after.toM;
    setMoved(
      exactKm(at) === exactKm(asked)
        ? ''
        : `Moved to ${exactKilometres(at)}: the ride is ${exactKilometres(totalM)}, and a part at least ${exactKilometres(MIN_PART_M)}.`,
    );
    onMove(end, asked);
    setTyped(null);
  };
  const handleKeyDown = (end: PartEnd, event: KeyboardEvent) => {
    if (event.key === 'Enter') settle();
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const metres = metresAfterKey(event.key, metresOf(end), totalM);
    setTyped(null);
    setProblem(null);
    setMoved('');
    if (metres !== null) onMove(end, metres);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        {FIELDS.map(({ end, label }) => (
          <div key={end} className="min-w-0 flex-1">
            <TextField
              label={label}
              inputMode="decimal"
              autoComplete="off"
              value={typed?.end === end ? typed.text : exactKm(metresOf(end))}
              error={problem === end ? 'Type a distance, like 2.6' : undefined}
              onChange={(event) => {
                setTyped({ end, text: event.target.value });
                setProblem(null);
                setMoved('');
              }}
              onBlur={settle}
              onKeyDown={(event) => handleKeyDown(end, event)}
            />
          </div>
        ))}
      </div>
      <p role="status" className="text-sm/5 text-text-tertiary empty:hidden">
        {moved}
      </p>
    </div>
  );
}
