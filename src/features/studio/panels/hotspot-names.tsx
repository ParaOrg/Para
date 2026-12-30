import { useId } from 'react';

import { TextField } from '@/design-system/primitives/text-field';
import type { HotspotKind } from '@/features/routes/model/hotspots';
import { isCoarsePointer } from '@/shared/utils/coarse-pointer';

import { PanelNote } from '../common/panel-note';

interface HotspotNamesProps {
  kind: HotspotKind;
  name: string;
  onNameChange: (name: string) => void;
  informal: string;
  onInformalChange: (informal: string) => void;
  /** The stop names already in use, offered as suggestions. */
  knownInformal: readonly string[];
  /** The boxes its names make it one of (sharedPlaceWords); null when it stands alone. */
  sharedWith: string | null;
}

/** A hotspot's two names (the studio's Figma, G2): what is written there, and what people say. */
export function HotspotNames({
  kind,
  name,
  onNameChange,
  informal,
  onInformalChange,
  knownInformal,
  sharedWith,
}: HotspotNamesProps) {
  const listId = useId();
  const hintId = useId();
  return (
    <section className="flex flex-col gap-3">
      <TextField
        label="Ground name (as written on the ground)"
        required
        // eslint-disable-next-line jsx-a11y/no-autofocus -- naming the box is all this step opens for; not on touch, where it would open the keyboard unasked
        autoFocus={!isCoarsePointer}
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        onClear={() => onNameChange('')}
        placeholder={kind === 'terminal' ? 'SM Fairview Terminal A' : 'SM Fairview Ilalim'}
      />
      <TextField
        label="Stop name (what people say, optional)"
        value={informal}
        onChange={(e) => onInformalChange(e.target.value)}
        onClear={() => onInformalChange('')}
        list={listId}
        aria-describedby={hintId}
        placeholder="SM Fairview"
      />
      <datalist id={listId}>
        {knownInformal.map((known) => (
          <option key={known} value={known} />
        ))}
      </datalist>
      <p id={hintId} className="text-sm/5 text-para-text-secondary">
        Boxes that share a stop name are one hotspot, whatever is written on each. Route names read
        it.
      </p>
      {sharedWith && <PanelNote tone="info">{sharedWith}</PanelNote>}
    </section>
  );
}
