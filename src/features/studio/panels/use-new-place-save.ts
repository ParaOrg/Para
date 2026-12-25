import { useContext, useRef, useState } from 'react';

import type { Ring } from '@/features/routes/geo/ring';
import type { HotspotKind, HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { hotspotRefusal, newPlaceRefusal } from './hotspot-checks';
import { parseAliases } from './parse-aliases';
import { SaveSourceContext } from './save-source';
import { useNearLines } from './use-near-lines';
import { saveNewPlaceDraft } from '../data/draft-new-place';

interface UseNewPlaceSaveOptions {
  ring: Ring;
  hotspots: HotspotRow[];
  directions: DirectionRow[];
  onSaved: (place: HotspotRow) => void;
}

interface NewPlaceFields {
  kind: HotspotKind;
  name: string;
  informal: string;
}

/**
 * The save of a place made from the route's save panel: the hotspot panel's
 * own checks (hotspotRefusal) and a draft of its own (saveNewPlaceDraft), so a
 * place made here has the refusals and the links of one drawn on the map. Ready once the
 * lines near the box are read, which its links are worked out on.
 */
export function useNewPlaceSave({ ring, hotspots, directions, onSaved }: UseNewPlaceSaveOptions) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const source = useContext(SaveSourceContext);
  const lined = useNearLines(ring, directions, setError);
  // A save in flight, read before the next render has set isBusy: two Enters in
  // one tick must write one box.
  const isSaving = useRef(false);
  // The new place's id, the same on every retry: a draft whose answer was lost
  // is updated, not made a second time.
  const draftId = useRef<string | null>(null);

  async function save({ kind, name, informal }: NewPlaceFields) {
    // Not before the lines near the box are read: a hintuan's links are worked
    // out on them, and the overviews in their place would link the wrong stretch.
    if (isSaving.current || lined === null) return;
    setError(null);
    if (name.trim() === '') {
      setError('Give the place the name written on the ground.');
      return;
    }
    const refusal =
      newPlaceRefusal(hotspots, { kind, name, informal }) ??
      hotspotRefusal({ ring, hotspots, hotspotId: null });
    if (refusal) {
      setError(refusal);
      return;
    }
    isSaving.current = true;
    setIsBusy(true);
    try {
      // Its box stands on the end of the line being drawn, so the line's upload is asked about.
      await source?.check();
      const input = {
        hotspotId: null,
        kind,
        name,
        informal,
        aliases: parseAliases('', [name, informal]),
        note: '',
        ring,
        // A terminal's routes are ticked by hand; none is drawn yet to tick.
        directionIds: kind === 'terminal' ? [] : undefined,
        directions: lined,
        // Every saved hotspot: the new hintuan is linked to the directions it stands beside too.
        hotspots,
      };
      draftId.current ??= crypto.randomUUID();
      onSaved(await saveNewPlaceDraft(input, draftId.current));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      isSaving.current = false;
      setIsBusy(false);
    }
  }

  return { isBusy, isReady: lined !== null, error, save };
}
