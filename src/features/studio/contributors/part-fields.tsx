import { TextField } from '@/design-system/primitives/text-field';

import type { PartFieldsState } from './use-part-fields';
import { PanelNote } from '../common/panel-note';
import type { PartEnd } from '../strip/part-range';

export const PART_FIELD_LABELS: Record<PartEnd, string> = { from: 'From (km)', to: 'To (km)' };
const ENDS = ['from', 'to'] as const satisfies readonly PartEnd[];

/** Where the part starts and ends, typed in kilometres along the ride (usePartFields). */
export function PartFields({
  textOf,
  wrongEnd,
  isLocked,
  moved,
  settle,
  handleChange,
  handleKeyDown,
}: PartFieldsState) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {ENDS.map((end) => (
          <div key={end} className="min-w-0 flex-1">
            <TextField
              label={PART_FIELD_LABELS[end]}
              inputMode="decimal"
              autoComplete="off"
              value={textOf(end)}
              disabled={isLocked}
              error={wrongEnd === end ? 'Type a distance, like 2.6' : undefined}
              onChange={(event) => handleChange(end, event.target.value)}
              onBlur={settle}
              onKeyDown={(event) => handleKeyDown(end, event)}
            />
          </div>
        ))}
      </div>
      {moved && <PanelNote tone="info">{moved}</PanelNote>}
    </div>
  );
}
