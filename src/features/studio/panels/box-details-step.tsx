import { useEffect, useRef } from 'react';

import { CAROUSEL_LINE } from '@/features/routes/model/busway';
import { isCoarsePointer } from '@/shared/utils/coarse-pointer';

import { BoxBoundField } from './box-bound-field';
import { CarouselStationField } from './carousel-station-field';
import { EntryPointPlacing } from './entry-point-placing';
import { EntryPointsSection } from './entry-points-section';
import type { HotspotFormOptions } from './hotspot-form-options';
import { HotspotNames } from './hotspot-names';
import { PassesThrough } from './passes-through';
import { TerminalChecklist } from './terminal-checklist';
import type { useHotspotForm } from './use-hotspot-form';
import { PanelNote } from '../common/panel-note';
import { isPlannedStation } from '../data/takes-bound';
import { NO_ENTRY_POINTS_HERE } from '../drawing/entry-point-words';

interface BoxDetailsStepProps extends Pick<HotspotFormOptions, 'draw' | 'existing'> {
  form: ReturnType<typeof useHotspotForm>;
  isPhone: boolean;
}

/**
 * The second step of a hotspot's form (the studio's Figma, G2 to G4): its names, which way a
 * hintuan serves or a station's entry points, and what it links. On a phone the map needs the room
 * while an entry point waits for its spot, so only that is said then; what was typed is kept.
 */
export function BoxDetailsStep({ draw, existing, form, isPhone }: BoxDetailsStepProps) {
  const { entryPoints, controlPoints } = draw;
  const { kind, station } = form;
  const topRef = useRef<HTMLDivElement>(null);
  // Next is gone from the page with the step it was on. The first field takes the focus by itself,
  // but not under a finger, where it would open the keyboard: the step itself has it there.
  useEffect(() => {
    if (isCoarsePointer) topRef.current?.focus({ preventScroll: true });
  }, []);
  if (isPhone && entryPoints.isPlacing) return <EntryPointPlacing entryPoints={entryPoints} />;
  const hasNoEntryPoints = station === CAROUSEL_LINE || isPlannedStation(existing);

  return (
    <div ref={topRef} tabIndex={-1} className="flex flex-col gap-6 outline-none">
      <HotspotNames kind={kind} {...form.names} sharedWith={form.sharedWith} />
      {form.boxBound && <BoxBoundField {...form.boxBound} />}
      <EntryPointsSection entryPoints={entryPoints} ring={controlPoints} />
      {!entryPoints.station && hasNoEntryPoints && (
        <PanelNote tone="info">{NO_ENTRY_POINTS_HERE}</PanelNote>
      )}
      {kind === 'terminal' ? (
        <TerminalChecklist {...form.checklist} />
      ) : (
        <>
          <PassesThrough {...form.passes} />
          <CarouselStationField line={station} onChange={form.onStationChange} />
        </>
      )}
    </div>
  );
}
