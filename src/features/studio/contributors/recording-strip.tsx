import { useMemo } from 'react';

import { gapsOf } from './recording-gaps';
import { stripMarks, stripStretches, stripSummary } from './recording-strip-data';
import type { OpenedRecordingState } from './use-opened-recording';
import type { usePointedPlace } from './use-pointed-place';
import type { Contribution, ContributionDetail } from '../data/contributions-read';
import { PlacesStrip } from '../strip/places-strip';

interface RecordingStripProps {
  contribution: Contribution;
  detail: ContributionDetail;
  recording: Pick<OpenedRecordingState, 'stretches' | 'way' | 'placeOf'>;
  place: Pick<ReturnType<typeof usePointedPlace>, 'lit' | 'openPlace' | 'point' | 'open'>;
  /** In the panel, which is narrow, not along the map's foot. */
  isInPanel: boolean;
}

/** An opened recording from its start to its end, by time (the studio's Figma, J4). */
export function RecordingStrip({
  contribution: c,
  detail,
  recording: { stretches, way, placeOf },
  place: { lit, openPlace, point, open },
  isInPanel,
}: RecordingStripProps) {
  // Memoized: a long recording has thousands of points, and pointing draws the strip again.
  const line = useMemo(
    () => stripStretches(c, stretches, gapsOf(c, detail.trail)),
    [c, stretches, detail],
  );
  const marks = useMemo(() => stripMarks(c, way, placeOf), [c, way, placeOf]);
  return (
    <PlacesStrip
      title="From start to end"
      summary={stripSummary(c, way, isInPanel)}
      stretches={line}
      marks={marks}
      pointedKey={lit?.key ?? null}
      openKey={openPlace?.key ?? null}
      onPoint={point}
      onOpen={open}
    />
  );
}
