import { Button } from '@/design-system/primitives/button';
import { PinIcon } from '@/features/routes/search/search-icons';
import type { LngLat } from '@/shared/utils/geo';

import type { OldParaStart } from './use-old-para-route-start';
import { CheckSpotList } from '../osm-routes/check-spot-list';
import type { CheckSpot } from '../osm-routes/check-spots';
import { LineSourceHint } from '../osm-routes/line-source-hint';

interface OldParaRouteHintProps {
  start: OldParaStart;
  spots: CheckSpot[];
  /** Takes the camera to a place to check, or to the end to draw to. */
  onLookAt: (at: LngLat) => void;
  onForget: () => void;
}

/**
 * In the drawing's panel while its line came from an old Para route (Figma 72:1574): which, and the
 * places to check against its line, or, for one with no line, the way to its end.
 */
export function OldParaRouteHint({ start, spots, onLookAt, onForget }: OldParaRouteHintProps) {
  const { end } = start;
  return (
    <LineSourceHint title="From an old Para route" name={start.name}>
      {start.part ? (
        <>
          <CheckSpotList spots={spots} lineOwner="the old route’s" onLookAt={onLookAt} />
          <p>Fix the line, then press Done and choose its route, direction, ends and hotspots.</p>
        </>
      ) : (
        <p>The old app has no line for it: draw it by hand along the streets it takes.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {end && (
          <Button
            variant="secondary"
            size="small"
            label="Look at its end"
            firstIcon={<PinIcon />}
            onClick={() => onLookAt(end)}
          />
        )}
        <Button variant="secondary" size="small" label="Not from old Para" onClick={onForget} />
      </div>
      <p>{start.paraId}, from the old Para app.</p>
    </LineSourceHint>
  );
}
