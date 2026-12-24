import { useId } from 'react';

import { TextField } from '@/design-system/primitives/text-field';
import { coarse } from '@/features/routes/map/map-view';

import { StatusPill } from './status-pill';

interface HotspotInformationProps {
  /** The heading's id, which names the form. */
  headingId: string;
  kind: 'terminal' | 'hintuan';
  /** Whether it is saved already: the line under the heading says update, not save. */
  isSaved: boolean;
  hasDraft: boolean;
  /** Beside the map, where the keys still draw, so no field takes the focus. */
  isBeside: boolean;
  name: string;
  onNameChange: (name: string) => void;
  informal: string;
  onInformalChange: (informal: string) => void;
  /** The informal names already in use, offered as suggestions. */
  knownInformal: readonly string[];
}

/** The top of a hotspot's sidebar: what it is, whether a draft is stored for it, and its two names. */
export function HotspotInformation({
  headingId,
  kind,
  isSaved,
  hasDraft,
  isBeside,
  name,
  onNameChange,
  informal,
  onInformalChange,
  knownInformal,
}: HotspotInformationProps) {
  const informalListId = useId();
  const stopNameHintId = useId();
  const label = kind === 'terminal' ? 'Terminal' : 'Hintuan';
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="text-xl/7 font-semibold text-content-primary">
          {label} Information
        </h2>
        {hasDraft && <StatusPill status="draft" />}
      </div>
      <p className="-mt-2 text-xs text-content-quaternary">
        {isSaved ? `Update this ${label.toLowerCase()}` : `Save this ${label.toLowerCase()}`}
      </p>
      <div>
        <TextField
          label={
            <>
              Ground name <span className="text-content-disabled">(as written on the ground)</span>
            </>
          }
          required
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the sheet over the map opens for typing, so its first field takes focus; not on touch, where it would open the keyboard unasked, nor beside the map, where the keys still draw
          autoFocus={!coarse && !isBeside}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onClear={() => onNameChange('')}
          placeholder={kind === 'terminal' ? 'SM Fairview Terminal A' : 'SM Fairview Ilalim'}
        />
      </div>

      <div>
        <TextField
          label={
            <>
              Stop name <span className="text-content-disabled">(what people say — optional)</span>
            </>
          }
          value={informal}
          onChange={(e) => onInformalChange(e.target.value)}
          onClear={() => onInformalChange('')}
          list={informalListId}
          aria-describedby={stopNameHintId}
          placeholder="SM Fairview"
        />
        <datalist id={informalListId}>
          {knownInformal.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <p id={stopNameHintId} className="mt-1 text-[11px] text-content-disabled">
          Boxes that share a hotspot name are one hotspot, whatever is written on each. Route names
          read it.
        </p>
      </div>
    </section>
  );
}
