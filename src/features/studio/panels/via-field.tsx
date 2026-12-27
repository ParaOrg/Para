import { TextField } from '@/design-system/primitives/text-field';

import { useMedia } from '../contributors/use-media';

/** A tablet, whose panel has no room for the longer words. */
const NARROW_PANEL = '(width >= 40rem) and (width < 64rem)';

interface ViaFieldProps {
  value: string;
  isLoop: boolean;
  /** The route's facts are fixed: a return trip, or a new route already written. */
  isLocked: boolean;
  /** Why it has to change before the route can be saved. */
  error?: string;
  onChange: (via: string) => void;
}

/**
 * A route's via: what tells it from another with the same ends, or an ikot from another with its
 * name. The empty field says which.
 */
export function ViaField({ value, isLoop, isLocked, error, onChange }: ViaFieldProps) {
  const isNarrow = useMedia(NARROW_PANEL);
  const whenNeeded = isLoop
    ? 'Only if another ikot has this name.'
    : isNarrow
      ? 'Only if both ends are shared'
      : 'Only if another route shares both ends.';
  return (
    <TextField
      label="Via (if applicable)"
      placeholder={error ? 'Add a via' : whenNeeded}
      error={error}
      disabled={isLocked}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onClear={() => onChange('')}
    />
  );
}
