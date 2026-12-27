import type { Hotspot } from '@/features/routes/model/hotspots';
import { directionEndHotspots, directionLine } from '@/features/routes/model/routes';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { offeredSignboards, shownSignboards, type ShownSignboard } from './shown-signboards';
import type { SignboardLibraryDoor } from './use-signboard-library';
import { OTHER_EDITOR, type DraftLock } from '../data/draft-lock';
import type { Signboard } from '../data/signboard-library-read';
import { withSignboardChange, type SignboardListChange } from '../data/signboard-list-change';
import { useDirectionDraftQuery } from '../data/use-direction-draft-query';
import { useSignboardChanges } from '../data/use-signboard-changes';
import { useSignboardLibraryQuery } from '../data/use-signboard-library-query';
import { useDraftLock } from '../panels/use-draft-lock';

/** What the map holds of its hotspots, and which each direction passes (useSavedHotspots). */
export interface MapHotspots {
  hotspots: readonly Hotspot[];
  hotspotsAlong: (directionId: string, line: readonly LngLat[]) => readonly Hotspot[];
}

/** The boards of one direction, once the library and its draft are read. */
export interface DirectionBoards {
  status: 'ready';
  shown: readonly ShownSignboard[];
  offered: readonly Signboard[];
  /** Every signboard of the library at a place it passes, on or off, in the order it passes them. */
  fitting: readonly Signboard[];
  /** The hotspots it passes, its two ends among them, in the order it reaches them. */
  passed: readonly Hotspot[];
  /** Why the last change was refused; null once another is made. */
  problem: string | null;
  /** Why none can be changed: another editor holds the route's draft. Null when they can. */
  lockedReason: string | null;
  switchOn: (signboard: Pick<Signboard, 'fileName' | 'fileNames'>) => void;
  switchOff: (row: ShownSignboard) => void;
  /** Moves a row by so many places; where it stands then, or null where it cannot go so far. */
  moveBy: (row: ShownSignboard, places: number) => number | null;
}

export type DirectionSignboards =
  | DirectionBoards
  | { status: 'loading' }
  | { status: 'failed'; retry: () => void }
  /** This database has no library yet. */
  | { status: 'no-library' };

const REFUSED = {
  on: 'It was not switched on.',
  off: 'It was not switched off.',
  move: 'It was not moved.',
} satisfies Record<SignboardListChange['kind'], string>;

function lockedReason(lock: DraftLock): string {
  switch (lock.state) {
    case 'checking':
      return 'Checking whether another editor is changing this route…';
    case 'unknown':
      return 'Could not check whether another editor is changing this route.';
    case 'other':
      return `This route is being changed by ${lock.name ?? OTHER_EDITOR}, so its signboards can’t be switched.`;
  }
}

/**
 * One direction's signboards for the route card: those its route's draft shows, or the approved
 * list with no draft, and those it is offered because it passes their place. A change is on show
 * at once and is saved to the draft after those before it; refused, it is undone and said, on the
 * card or in the library, whichever is open by then: the door between them keeps it.
 */
export function useDirectionSignboards(
  direction: DirectionRow,
  { hotspots, hotspotsAlong }: MapHotspots,
  { refusal, setRefusal }: Pick<SignboardLibraryDoor, 'refusal' | 'setRefusal'>,
): DirectionSignboards {
  const library = useSignboardLibraryQuery();
  const draft = useDirectionDraftQuery(direction.routeId, direction.id);
  const { lock } = useDraftLock('route', direction.routeId);
  const { pending, pendingNow, change } = useSignboardChanges(direction, (asked, error) =>
    setRefusal({
      directionId: asked.direction.id,
      fileNames: asked.change.fileNames,
      text: `${REFUSED[asked.change.kind]} ${error.message}`,
    }),
  );

  if (library.data?.isInPlace === false) return { status: 'no-library' };
  if (library.isError || draft.isError)
    return {
      status: 'failed',
      retry: () => {
        if (library.isError) void library.refetch();
        if (draft.isError) void draft.refetch();
      },
    };
  if (library.isPending || draft.isPending) return { status: 'loading' };

  const { signboards } = library.data;
  const saved = draft.data.signboards ?? direction.signboards ?? [];
  const shownWith = (changes: readonly SignboardListChange[]) =>
    shownSignboards(changes.reduce(withSignboardChange, [...saved]), signboards);
  const shown = shownWith(pending);
  const passed = hotspotsPassed(direction, draft.data.hotspotIds, { hotspots, hotspotsAlong });
  const make = (asked: SignboardListChange) => {
    setRefusal(null);
    change(asked);
  };
  return {
    status: 'ready',
    shown,
    offered: offeredSignboards(shown, signboards, passed, hotspots),
    fitting: offeredSignboards([], signboards, passed, hotspots),
    passed,
    problem: refusal?.directionId === direction.id ? refusal.text : null,
    lockedReason: lock && lockedReason(lock),
    switchOn: ({ fileName, fileNames }) => make({ kind: 'on', fileName, fileNames }),
    switchOff: ({ fileNames }) => make({ kind: 'off', fileNames }),
    moveBy: (row, places) => {
      const order = shownWith(pendingNow());
      const from = order.findIndex((other) => other.key === row.key);
      const to = from + places;
      if (from < 0 || to < 0 || to >= order.length) return null;
      const others = order.filter((other) => other.key !== row.key);
      make({ kind: 'move', fileNames: row.fileNames, before: others[to]?.fileNames[0] ?? null });
      return to;
    },
  };
}

/** The hotspots a direction starts from, passes and ends at; its draft's links, when it has one. */
function hotspotsPassed(
  direction: DirectionRow,
  draftedIds: readonly string[] | null,
  { hotspots, hotspotsAlong }: MapHotspots,
): Hotspot[] {
  const byId = new Map(hotspots.map((hotspot) => [hotspot.id, hotspot]));
  const { fromHotspot, toHotspot } = directionEndHotspots(direction);
  const between =
    draftedIds ?? hotspotsAlong(direction.id, directionLine(direction)).map((h) => h.id);
  return [...new Set([fromHotspot, ...between, toHotspot])].flatMap((id) => {
    const hotspot = id === null ? undefined : byId.get(id);
    return hotspot ? [hotspot] : [];
  });
}
