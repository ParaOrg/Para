import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';

import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';
import { useMarkerElement } from '@/features/routes/map/use-map-marker';
import { cn } from '@/shared/utils/cn';
import { metresPerPixel, sliceLine, type LngLat } from '@/shared/utils/geo';

import { exactKilometres } from './contribution-format';
import { addPart, removePart, setPart } from './part-layers';
import { useMapHandle } from './use-map-handle';
import type { TakenPart } from './use-taken-part';
import { endSlider } from '../strip/end-slider';
import { metresNear } from '../strip/metres-near';
import { PartHandle } from '../strip/part-handle';
import { metresAfterKey, onStep, type PartEnd } from '../strip/part-range';

/** Within this of the line's nearest pass, a drag stays on the pass it is on, in pixels. */
const SAME_PASS_PX = 24;

interface PartOnMapProps {
  map: MapLibreMap;
  taken: TakenPart;
}

/** The part on the recording's own line (the studio's Figma, J5), a handle on either end of it. */
export function PartOnMap({ map, taken }: PartOnMapProps) {
  const { line, part, inside } = taken;
  const drawn = useMemo(() => sliceLine(line, part.fromM, part.toM), [line, part]);
  const keys = inside.map(({ key }) => key).join(' ');
  useEffect(() => {
    const stop = drawOnEachStyle(map, () => {
      removePart(map);
      addPart(map);
    });
    return () => {
      stop();
      onceStyled(map, () => removePart(map));
    };
  }, [map]);
  useEffect(
    () => drawOnEachStyle(map, () => setPart(map, drawn, keys.split(' '))),
    [map, drawn, keys],
  );
  const [from, to] = [drawn[0], drawn[drawn.length - 1]];
  // Each end's words stand on the side away from the other's, so a short part covers neither.
  const isGoingUp = to[1] >= from[1];
  return (
    <>
      <EndOnMap {...{ map, taken }} end="from" at={from} isLabelBelow={isGoingUp} />
      <EndOnMap {...{ map, taken }} end="to" at={to} isLabelBelow={!isGoingUp} />
    </>
  );
}

interface EndOnMapProps extends PartOnMapProps {
  end: PartEnd;
  at: LngLat;
  isLabelBelow: boolean;
}

function EndOnMap({ map, taken, end, at, isLabelBelow }: EndOnMapProps) {
  const { line, part, totalM, move, isLocked } = taken;
  const el = useMarkerElement('part-end');
  const metres = end === 'from' ? part.fromM : part.toM;
  useMapHandle(map, el, at, {
    onDrag: (to) => {
      const slackM = SAME_PASS_PX * metresPerPixel(to[1], map.getZoom());
      move(end, onStep(metresNear(line, to, metres, slackM), totalM));
    },
    onKey: (key) => {
      const after = metresAfterKey(key, metres, totalM);
      if (after !== null) move(end, after);
      return after !== null;
    },
  });
  return createPortal(
    <div
      {...endSlider({ part, end, totalM, wordsOf: exactKilometres, where: 'on the map', isLocked })}
      className="relative cursor-grab touch-none rounded-full active:cursor-grabbing"
    >
      <PartHandle />
      <span
        aria-hidden
        className={cn(
          'absolute left-1/2 -translate-x-1/2 rounded-lg bg-para-surface-inverse px-2 py-1 font-sn-pro text-xs/4 font-bold whitespace-nowrap text-para-text-inverse',
          isLabelBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5',
        )}
      >
        {end === 'from' ? 'From' : 'To'} {exactKilometres(metres)}
      </span>
    </div>,
    el,
  );
}
