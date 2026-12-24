import { Button } from '@/design-system/primitives/button';
import type { LngLat } from '@/shared/utils/geo';

import type { OldParaStart } from './use-old-para-route-start';
import { LINE_SOURCE_HINT } from '../drawing/draw-toolbar-look';
import { CheckSpotList } from '../osm-routes/check-spot-list';
import type { CheckSpot } from '../osm-routes/check-spots';

interface OldParaRouteHintProps {
  start: OldParaStart;
  spots: CheckSpot[];
  /** Takes the camera to a place to check, or to the end to draw to. */
  onLookAt: (at: LngLat) => void;
  onForget: () => void;
}

/**
 * Over the Playground while a drawing came from an old Para route: which, and the places to
 * check against its line, or, for one with no line, the way to its end. A placeholder look, as
 * the OSM hint's, until the owner designs it.
 */
export function OldParaRouteHint({ start, spots, onLookAt, onForget }: OldParaRouteHintProps) {
  const { end } = start;
  return (
    <section aria-label="From an old Para route" className={LINE_SOURCE_HINT}>
      <h2 className="text-base font-bold text-content-primary">From old Para: {start.name}</h2>
      <p className="text-xs text-content-tertiary">Placeholder look</p>
      {start.part ? (
        <CheckSpotList spots={spots} lineOwner="the old route’s" onLookAt={onLookAt} />
      ) : (
        <p>The old app has no line for it: draw it by hand along the streets it takes.</p>
      )}
      {end && (
        <Button
          variant="secondary"
          size="small"
          label="Look at its end"
          onClick={() => onLookAt(end)}
        />
      )}
      <p>
        {start.part ? 'Fix the line' : 'Draw the line'}, then press Done and choose its route,
        direction, ends and boxes.
      </p>
      <p className="text-xs text-content-tertiary">{start.paraId}, from the old Para app.</p>
      <Button variant="secondary" label="Not from old Para" onClick={onForget} />
    </section>
  );
}
