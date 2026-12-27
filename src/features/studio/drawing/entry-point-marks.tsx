import type { MapLibreMap } from 'maplibre-gl';
import { useId } from 'react';

import { EntryPointMark } from './entry-point-mark';
import { MOVE_KEYS } from './entry-point-words';
import type { Drawing } from './use-drawing';

interface EntryPointMarksProps {
  map: MapLibreMap | null;
  draw: Pick<Drawing, 'controlPoints' | 'entryPoints'>;
}

/** The entry points of the station whose box is open, on the map, and each move of one said. */
export function EntryPointMarks({ map, draw }: EntryPointMarksProps) {
  const hintId = useId();
  const { station, selectedId, spoken } = draw.entryPoints;
  if (!map || !station) return null;
  return (
    <div data-testid="entry-point-marks" className="sr-only">
      {station.points.map((point) => (
        <EntryPointMark
          key={point.id}
          map={map}
          line={station.line}
          point={point}
          ring={draw.controlPoints}
          isSelected={point.id === selectedId}
          entryPoints={draw.entryPoints}
          hintId={hintId}
        />
      ))}
      <p id={hintId} hidden>
        {MOVE_KEYS}
      </p>
      <p role="status">{spoken}</p>
    </div>
  );
}
