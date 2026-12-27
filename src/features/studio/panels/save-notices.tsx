import type { DirectionRow } from '@/features/routes/model/routes';

import { PanelNote } from '../common/panel-note';
import { routeStreets } from '../drawing/streets';
import type { Drawing } from '../drawing/use-drawing';

interface SaveNoticesProps {
  /** The drawing's stretches, for the streets they run along. */
  segments: Drawing['segments'];
  hotspotsCount: number;
  /** The slot's direction, the end the line starts nearer, and the end it should. */
  wrongWay: { direction: string; startsAt: string; from: string } | null;
  borrowed: { metres: number; parent: DirectionRow } | null;
  sameEnds: { name: string; drawn: boolean } | null;
  direction: string;
  /** Each end of a return trip that stops short of the other way's (loop-closing.ts). */
  loop?: readonly string[];
  /** The line is an ikot: no ends, so no hotspots are needed to end at. */
  isLoop?: boolean;
  /** An ikot's places the line passes more than once: only the first pass is listed. */
  passedTwice?: readonly string[];
}

/**
 * What a route's details say about its line before it is saved (the studio's Figma, E3): a return
 * trip drawn from the wrong end, what an Extend shares with its parent, ends that already make a
 * route, street names still missing, and no hotspots at all to end at. Each says and never blocks;
 * the `save-*` test ids are the suites'.
 */
export function SaveNotices({
  segments,
  hotspotsCount,
  wrongWay,
  borrowed,
  sameEnds,
  direction,
  loop = [],
  isLoop = false,
  passedTwice = [],
}: SaveNoticesProps) {
  const { missing } = routeStreets(segments);
  return (
    <>
      {wrongWay && (
        <PanelNote tone="warning" testId="save-wrong-way">
          This is the slot for <strong>{wrongWay.direction}</strong>, but the line starts nearer{' '}
          {wrongWay.startsAt}. If you drew it from the wrong end, go back and redraw it starting at{' '}
          {wrongWay.from}; if the jeep really leaves from there, save anyway.
        </PanelNote>
      )}
      {passedTwice.length > 0 && (
        <PanelNote tone="warning" testId="save-passed-twice">
          This ikot passes {passedTwice.join(', ')} more than once. Only the first pass is listed,
          so a rider cannot pick the second.
        </PanelNote>
      )}
      {sameEnds && (
        <PanelNote tone={sameEnds.drawn ? 'problem' : 'info'} role="status" testId="save-same-ends">
          {sameEnds.drawn ? (
            <>
              <strong>{sameEnds.name}</strong> already has {direction || 'this direction'} drawn. To
              change it, open it and press Edit route.
            </>
          ) : (
            <>
              <strong>{sameEnds.name}</strong> already exists, and {direction || 'this direction'}{' '}
              is still undrawn: this line fills it. The route’s signboard, vehicle and fare stay as
              they are.
            </>
          )}
        </PanelNote>
      )}
      {borrowed && (
        <PanelNote tone="info" testId="save-borrowed">
          Shares {(borrowed.metres / 1000).toFixed(2)} km with{' '}
          <strong>{borrowed.parent.name}</strong> ({borrowed.parent.route.name}), copied from it. If
          that line is changed later, this one can follow.
        </PanelNote>
      )}
      {loop.map((text) => (
        <PanelNote key={text} tone="info" testId="save-loop">
          {text}
        </PanelNote>
      ))}
      {missing > 0 && (
        <PanelNote tone="warning">
          No street names yet for {missing === 1 ? 'one stretch' : `${missing} stretches`}. Moving a
          point routes its stretches again and fills them in.
        </PanelNote>
      )}
      {!isLoop && hotspotsCount === 0 && (
        <PanelNote tone="warning">
          No hotspots yet. A route is named after the hotspots at its two ends, so draw a terminal
          at each end of this line first, then come back and save.
        </PanelNote>
      )}
    </>
  );
}
