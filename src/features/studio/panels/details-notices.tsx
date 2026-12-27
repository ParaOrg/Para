import { hotspotLabel } from '@/features/routes/model/hotspots';
import type { Segment } from '@/shared/utils/geo';

import { SaveNotices } from './save-notices';
import type { useSavePanel } from './use-save-panel';

interface DetailsNoticesProps {
  segments: Segment[];
  panel: ReturnType<typeof useSavePanel>;
}

/** What to look at before a route is saved, read from its form: the way it runs, what it shares. */
export function DetailsNotices({ segments, panel }: DetailsNoticesProps) {
  const { ends, facts, isLoop } = panel;
  const { hotspots, head, tail } = ends;
  const { reversed, direction, borrowParent } = facts;
  const wrongWay =
    !isLoop && facts.wrongWayRound && head && tail
      ? {
          direction,
          startsAt: hotspotLabel(reversed ? head : tail),
          from: hotspotLabel(reversed ? tail : head),
        }
      : null;
  return (
    <SaveNotices
      segments={segments}
      loop={panel.otherWay.loop}
      hotspotsCount={hotspots.length}
      isLoop={isLoop}
      passedTwice={isLoop ? facts.placesPassedTwice : []}
      wrongWay={wrongWay}
      borrowed={
        borrowParent && facts.borrowedM > 0
          ? { metres: facts.borrowedM, parent: borrowParent }
          : null
      }
      sameEnds={facts.sameEnds}
      direction={direction}
    />
  );
}
