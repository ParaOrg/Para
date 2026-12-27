import { useCallback, useState } from 'react';

import type { Ring } from '@/features/routes/geo/ring';
import type { EntryPoint } from '@/features/routes/model/hotspot-schema';
import type { LngLat } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import { fromMiddle } from './entry-point-checks';
import { entryPointName, type Refusal } from './entry-point-words';
import type { DrawnEntryPoint, EntryPointBound, StationEntryPoints } from './station-entry-points';

/** A refusal, and the drawing it was said of: any change to that ends it. */
interface Refused {
  refusal: Refusal;
  ring: Ring;
  points: DrawnEntryPoint[] | undefined;
  selectedId: string | null;
}

/** What a screen reader is told, of the station open when it was said. */
interface Spoken {
  text: string;
  of: EntryPoint[] | undefined;
}

/**
 * What the drawing says of a station's entry points as they are edited: a spot refused, until the
 * selection, an entry point or a corner changes, by Undo and Redo too; and the words read out,
 * gone once another station opens.
 */
export function useEntryPointNotices(
  {
    station,
    ring,
    selectedId,
  }: { station: StationEntryPoints | null } & Omit<Refused, 'refusal' | 'points'>,
  { points: ringRef, station: stationRef, entryPoint: entryPointRef }: DrawRefs,
) {
  const [refused, setRefused] = useState<Refused | null>(null);
  const [said, setSaid] = useState<Spoken>({ text: '', of: undefined });
  const isRefusalOver =
    refused !== null &&
    (refused.ring !== ring ||
      refused.points !== station?.points ||
      refused.selectedId !== selectedId);
  // Dropped, not only hidden: Undo brings back the very lists it was said of.
  if (isRefusalOver) setRefused(null);

  const refuse = useCallback(
    (refusal: Refusal) =>
      setRefused({
        refusal,
        ring: ringRef.current,
        points: stationRef.current?.points,
        selectedId: entryPointRef.current,
      }),
    [ringRef, stationRef, entryPointRef],
  );
  const dismiss = useCallback(() => setRefused(null), []);
  /** Reads `text` out; nothing for ''. */
  const speak = useCallback(
    (text: string) => setSaid({ text, of: stationRef.current?.opened }),
    [stationRef],
  );
  /** Reads out where an entry point stands. */
  const say = useCallback(
    (bound: EntryPointBound, at: LngLat) =>
      speak(entryPointName(bound, fromMiddle(at, ringRef.current))),
    [speak, ringRef],
  );

  return {
    refusal: isRefusalOver ? null : (refused?.refusal ?? null),
    spoken: station && said.of === station.opened ? said.text : '',
    refuse,
    dismiss,
    speak,
    say,
  };
}

export type EntryPointNotices = ReturnType<typeof useEntryPointNotices>;
