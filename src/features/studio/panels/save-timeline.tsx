import { useState } from 'react';

import type { EndsTimeline } from '@/features/routes/model/trip-timeline';

import { routeStops } from './route-line-facts';
import { RouteStopsSection } from './route-stops-section';
import { PanelNote } from '../common/panel-note';

/** A line that passes more than this folds, so that what is under it stays in reach. */
const FOLDED_COUNT = 5;

interface SaveTimelineProps {
  isLoop: boolean;
  /** The places a loop goes round. */
  loopPlacesCount: number;
  /** What the line passes, by the rule the save will apply. */
  preview: EndsTimeline;
}

/**
 * What the line passes (the studio's Figma, E1), by the rule the save will apply, seen first and
 * stored the same. Until it passes a place between its ends, a note under it says how one gets there.
 */
export function SaveTimeline({ isLoop, loopPlacesCount, preview }: SaveTimelineProps) {
  const [isOpen, setIsOpen] = useState(false);
  const stops = routeStops(preview, isLoop);
  const isFolding = stops.length > FOLDED_COUNT + 1;
  const isCut = isFolding && !isOpen;
  const emptyHint = emptyTimelineHint(
    isLoop,
    loopPlacesCount,
    preview.before.length + preview.between.length + preview.after.length,
  );
  return (
    <div data-testid="save-timeline" className="flex shrink-0 flex-col gap-2">
      {stops.length > 0 && (
        <RouteStopsSection
          title="Passes through"
          isInForm
          testId="passes-through"
          stops={stops}
          shownCount={isCut ? FOLDED_COUNT : stops.length}
          isLoop={isLoop}
        />
      )}
      {isFolding && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="self-start rounded-sm text-sm/5 font-semibold text-para-text-action hover:underline"
        >
          {isOpen ? 'Show less' : `Show all ${stops.length}`}
        </button>
      )}
      {emptyHint && <PanelNote tone="info">{emptyHint}</PanelNote>}
    </div>
  );
}

function emptyTimelineHint(
  isLoop: boolean,
  loopPlacesCount: number,
  passed: number,
): string | null {
  if (isLoop)
    return loopPlacesCount === 0
      ? 'Goes round no place yet. Draw a hintuan across the road and it appears here.'
      : null;
  return passed === 0
    ? 'Passes through no hintuan yet. Draw one across the road and it appears here.'
    : null;
}
