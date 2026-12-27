import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';

import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';

import { addMarks, removeMarks, setMarks } from './marks-layer';
import { useContributionDetailQuery } from '../../data/use-contributions-query';
import { marksAlong, type WayPoint } from '../along-the-way';

const NONE: readonly WayPoint[] = [];

/**
 * What of a recording is beside the line drawn from it, on the map to look at only. Read from the
 * recording itself, never kept: any no from any read or check takes it all off the map at once.
 */
export function useMarksBesideLine(
  map: MapLibreMap | null,
  recordingId: string | null,
  keys: readonly string[],
): readonly WayPoint[] {
  const hasMarks = recordingId !== null && keys.length > 0;
  const { data: detail } = useContributionDetailQuery(hasMarks ? recordingId : null);
  // Memoized: the map draws them again whenever they are not the same ones.
  const marks = useMemo(
    () => (hasMarks && detail ? marksAlong(detail).filter(({ key }) => keys.includes(key)) : NONE),
    [hasMarks, detail, keys],
  );
  const isShown = marks.length > 0;
  useEffect(() => {
    if (!map || !isShown) return;
    const stop = drawOnEachStyle(map, () => {
      removeMarks(map);
      addMarks(map);
    });
    return () => {
      stop();
      onceStyled(map, () => removeMarks(map));
    };
  }, [map, isShown]);
  useEffect(() => {
    if (map && isShown) return drawOnEachStyle(map, () => setMarks(map, marks));
  }, [map, isShown, marks]);
  return marks;
}
