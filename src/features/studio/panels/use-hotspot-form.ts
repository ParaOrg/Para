import { useMemo, useState } from 'react';

import { hotspotLabel, hotspotRing, type HotspotRow } from '@/features/routes/model/hotspots';
import { isLoop } from '@/features/routes/model/routes';

import { groupBySignboard } from './hotspot-checks';
import type { HotspotFormOptions } from './hotspot-form-options';
import { arePlacesSame } from './is-as-stored';
import type { SaveIntent } from './save-intent';
import { useBoxBound } from './use-box-bound';
import { useHintuanLinks } from './use-hintuan-links';
import { useHotspotNames } from './use-hotspot-names';
import { useHotspotSave } from './use-hotspot-save';
import { useNearLines } from './use-near-lines';
import { useStoredDraft } from './use-stored-draft';
import { useTerminalTicks } from './use-terminal-ticks';

/** Offered to a caller that gives no hotspots: one list, so what is worked out from it is kept. */
const NO_HOTSPOTS: HotspotRow[] = [];

/** A hotspot's sidebar, less its look (HotspotPanel): its fields, what they link, its status and its saves. */
export function useHotspotForm({
  draw,
  existing,
  existingLinks,
  directions,
  hotspots = NO_HOTSPOTS,
  isPublished = false,
  onDrafted,
  onPublished,
  onConflict,
  onDiscarded,
}: HotspotFormOptions) {
  const { area, controlPoints: ring, entryPoints } = draw;
  const kind = area?.kind ?? 'hintuan';

  const { names, aliases } = useHotspotNames(existing, hotspots);
  const { name, informal } = names;
  const {
    busy,
    error,
    setError,
    save: saveHotspot,
  } = useHotspotSave({
    onDrafted,
    onPublished,
    onConflict,
  });
  const hotspotId = existing?.id ?? area?.hotspotId ?? null;

  // The directions the outline can reach, read in full; Save waits for them.
  const lined = useNearLines(ring, directions, setError);
  const lines = lined ?? directions;

  const [station, setStation] = useState(existing?.line ?? null);
  const { bound, choice, ...boundSave } = useBoxBound(kind, station, existing);
  const areLinesRead = lined !== null;
  const box = { ring, station, bound, hotspotId, name, informal };
  const {
    groups: hintuanGroups,
    besideIds,
    preview,
  } = useHintuanLinks({ ...box, lines, areLinesRead, hotspots });

  const { ticked, toggle } = useTerminalTicks({ kind, ring, existing, existingLinks, lined });
  // An ikot links the terminals on it by itself (terminalLinks), so it is not a choice here.
  const groups = useMemo(() => groupBySignboard(lines.filter((v) => !isLoop(v))), [lines]);

  // What Exit would lose, and Approve would leave out. The fields start as they are stored each time
  // the form opens, so they are held to that; the outline and the entry points are the drawing's,
  // which a form closed and opened again, or a reload, finds already changed.
  const fields = JSON.stringify([name, informal, station, bound, [...ticked].sort()]);
  const [openedFields] = useState(fields);
  const isChanged =
    fields !== openedFields ||
    entryPoints.toSave !== undefined ||
    !arePlacesSame(ring, existing ? hotspotRing(existing) : []);

  const save = (intent: SaveIntent) => {
    void saveHotspot(
      { ring, hotspots, hotspotId },
      {
        kind,
        name,
        informal,
        aliases,
        // Note is off the form for now; a box that has one keeps it.
        note: existing?.note ?? '',
        ring,
        directionIds: kind === 'terminal' ? [...ticked] : undefined,
        directions: lines,
        line: station,
        bound: boundSave.toSave,
        entryPoints: entryPoints.toSave,
        openedEntryPoints: entryPoints.station?.opened,
      },
      intent,
      () => {
        boundSave.onStored();
        entryPoints.onStored();
      },
    );
  };
  const stored = useStoredDraft({
    kind: 'hotspot',
    subjectId: existing?.id ?? null,
    isChanged,
    publishForm: () => save('publish'),
    onApproved: () => onPublished?.(existing?.id ?? ''),
    onDiscarded,
  });
  // Draft only when one is stored; published and as it was, Published; else nothing saved yet.
  const status = stored.footer.hasDraft
    ? 'draft'
    : isPublished && !isChanged
      ? 'published'
      : 'unsaved';

  return {
    kind,
    names,
    checklist: { groups, ticked, onToggle: toggle },
    /** The bound's control, and what the bound chosen does; null on a box that takes none. */
    boxBound: choice && { ...choice, preview, place: hotspotLabel(box) },
    passes: {
      groups: hintuanGroups,
      besideIds,
      station,
      onStationChange: setStation,
      isReading: !areLinesRead,
      isEverySkipped: hintuanGroups.length === 0 && !!preview && preview.skipped.length > 0,
    },
    /** Whether the lines the outline reaches are in: until then a save can't say what it links. */
    areLinesRead,
    corners: ring.length,
    isChanged,
    status,
    stored,
    save,
    busy,
    error,
  } as const;
}
