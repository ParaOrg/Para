import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import type { Ring } from '@/features/routes/geo/ring';
import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { fromMiddle } from './entry-point-checks';
import { DraggedFrom } from './entry-point-dragged-from';
import { dragWords, entryPointName } from './entry-point-words';
import { entranceFor, type DrawnEntryPoint, type EntryPointLine } from './station-entry-points';
import type { EntryPoints } from './use-entry-points';
import { markId } from './use-focus-after';
import { useMarkDrag } from './use-mark-drag';
import { useMarkKeys } from './use-mark-keys';
import { EntranceSignMarker } from '../maps/entrance-sign-marker';

interface EntryPointMarkProps {
  map: MapLibreMap;
  line: EntryPointLine;
  point: DrawnEntryPoint;
  /** The station's box: the sign is named by how far it is from the middle. */
  ring: Ring;
  isSelected: boolean;
  entryPoints: Pick<
    EntryPoints,
    'isPlacing' | 'select' | 'hold' | 'move' | 'step' | 'stopStepping' | 'remove'
  >;
  /** What the keys do, for a screen reader. */
  hintId: string;
}

/**
 * A station's entry point on the map (Figma 5417:3889, 3d): the sign commuters will see, as a
 * button that is dragged or moved by the arrow keys. While another is being placed, a tap goes
 * through it to the map.
 */
export function EntryPointMark(props: EntryPointMarkProps) {
  const { map, line, point, ring, isSelected, entryPoints, hintId } = props;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dragAt = useMarkDrag(map, buttonRef, {
    at: point.at,
    onHold: entryPoints.hold,
    onDrop: (at: LngLat) => entryPoints.move(point.id, at),
  });
  useMarkKeys(buttonRef, {
    onStep: (east, north, isRepeat) => entryPoints.step(point.id, east, north, isRepeat),
    onStepEnd: entryPoints.stopStepping,
    onDelete: () => entryPoints.remove(point.id),
  });
  const isOnTop = isSelected || dragAt !== null;
  const el = useMarkerElement('entry-point-mark');
  useMapMarker(map, el, dragAt ?? point.at, { onTap: () => entryPoints.select(point.id) });
  useEffect(() => {
    el.classList.toggle('z-1', isOnTop);
  }, [el, isOnTop]);

  const entrance = entranceFor(line, point.bound);
  const from = fromMiddle(point.at, ring);
  return (
    <>
      {dragAt && <DraggedFrom map={map} entrance={entrance} from={point.at} to={dragAt} />}
      {createPortal(
        <div className={cn('relative', entryPoints.isPlacing && 'pointer-events-none')}>
          <EntranceSignMarker
            ref={buttonRef}
            id={markId(point.id)}
            data-entry-point={point.id}
            entrance={entrance}
            isSelected={isOnTop}
            aria-label={entryPointName(point.bound, from)}
            aria-describedby={hintId}
          />
          {dragAt && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded-md bg-para-surface-default px-2 py-1 text-xs/4 font-semibold whitespace-nowrap text-para-text-primary shadow-large"
            >
              {dragWords(from, fromMiddle(dragAt, ring))}
            </span>
          )}
        </div>,
        el,
      )}
    </>
  );
}
