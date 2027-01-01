import type { ReactNode, Ref } from 'react';

import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { rideFactsOf } from './ride-facts-of';
import { TimelineRouteDetailCard, type TripSheet } from './timeline-route-detail-card';
import { fareFor, pickedFareFor, publishedSignboard, tripFacts } from './trip-facts';
import { useFareKind } from './use-fare-kind';
import { switchWord } from '../model/departures';
import type { Hotspot } from '../model/hotspots';
import type { Livery } from '../model/liveries';
import { otherRoutesFrom } from '../model/other-routes';
import { stationCode } from '../model/rail-codes';
import { LINE_NOTES, LOOP_WORD, type Direction } from '../model/routes';
import { directionRowParts } from '../model/row-name';
import type { TripTimeline } from '../model/trip-timeline';

/**
 * The chosen direction as Figma's trip card (TimelineRouteDetailCard), from the map file (tripFacts):
 * its ends and via, the ride's length and pesos, its stations' entrances and the hintuans on the way.
 * A picked hintuan's pill prices the ride to there. The address does not follow the card.
 */
export function TripCard({
  direction,
  directions,
  hotspots,
  timeline,
  livery,
  onSwitch,
  picked,
  pickedMetres,
  pickedCode,
  start = null,
  startCode = null,
  boardAt,
  onSetStart,
  onRemoveStart,
  onPick,
  onEnd,
  endPicked,
  dockRef,
  height,
  onOtherRoute,
  onDrawn,
  signboardUrl = publishedSignboard,
  extras,
  onDrawOtherWay,
  onClose,
  sheet,
}: {
  direction: Direction;
  directions: readonly Direction[];
  hotspots: readonly Hotspot[]; // Every one, for "View N more destinations" (otherRoutesFrom).
  timeline: TripTimeline;
  /** The colour it opened in, kept through SWITCH; its line wears it too. */
  livery: Livery;
  onSwitch: (sibling: Direction) => void;
  /** Escape, and a pull down where the sheet closes on one (TimelineRouteDetailCard's). */
  onClose: () => void;
  sheet?: TripSheet;
  /** The hintuan picked on the timeline (useRideTo), the ride's end, and how far the ride between the picks runs, when the line reaches them. */
  picked: string | null;
  pickedMetres: number | undefined;
  /** On a train, the picked station's sign code for its pill (useRideTo's `pickedCode`, the map's label's too); else null. */
  pickedCode: string | null;
  /** The hintuan made the ride's start (useRideTo's `startId`), or null: the ride leaves from the origin. */
  start?: string | null;
  /** On a train, the start station's sign code (useRideTo's `startCode`); else null. */
  startCode?: string | null;
  boardAt?: string | null; // Where the commuter boards, opened from Routes near (useFromYou's place).
  /** Set as start, under the picked hintuan's row (useRideTo's `setStart`). */
  onSetStart?: () => void;
  /** × Remove as start, under the start's row (useRideTo's `removeStart`). */
  onRemoveStart?: () => void;
  /** A stop's row tapped (useRideTo). Given or omitted with `onEnd`: omitted, picking is off. */
  onPick?: (id: string) => void;
  /** The origin's or the destination's row: that end on the map, the whole ride, or with a start the ride's end. */
  onEnd?: (end: 'from' | 'to') => void;
  /** The end picked from its row (useRideTo's `endPicked`), or null. */
  endPicked: 'from' | 'to' | null;
  dockRef: Ref<HTMLDivElement>;
  /** Its sheet's height, shared with the list or card behind it (BottomSheet). */
  height: SheetHeight;
  /** A row behind "View N more destinations" tapped: that direction's trip in this one's place. Without it, no rows. */
  onOtherRoute?: (direction: Direction) => void;
  onDrawn?: () => void; // Its body is on the page (TripBody).
  signboardUrl?: (name: string) => string; // Beside the published map, or the studio's bucket.
  extras?: ReactNode; // At the foot, the studio's alone: its facts, and Edit, Extend and Delete.
  /** The studio's: with the other way not drawn, SWITCH starts drawing it, not resting disabled. */
  onDrawOtherWay?: () => void;
}) {
  const trip = tripFacts(direction, directions, timeline);
  const { isLoop: loop, from, to, line, sibling, metres } = trip;
  const canDrawOtherWay = trip.isOtherWayUndrawn && !!onDrawOtherWay;
  const [fareKind, setFareKind] = useFareKind();
  const others = onOtherRoute ? otherRoutesFrom(directions, direction, hotspots) : [];
  return (
    <TimelineRouteDetailCard
      livery={livery}
      metres={metres}
      pickedMetres={pickedMetres}
      discounted={fareKind === 'discounted'}
      onDrawn={onDrawn}
      onDiscounted={(d) => setFareKind(d ? 'discounted' : 'regular')}
      fare={fareFor(direction, metres, timeline)}
      routeOrigin={from}
      hintuans={timeline.between}
      before={timeline.before}
      after={timeline.after}
      picked={picked}
      start={start}
      startCode={startCode}
      onSetStart={onSetStart}
      onRemoveStart={onRemoveStart}
      pickedFare={pickedFareFor(direction, pickedMetres, timeline, start, picked, endPicked)}
      pickedCode={pickedCode}
      onPick={onPick}
      onEnd={onEnd}
      endPicked={endPicked}
      dockRef={dockRef}
      height={height}
      routeDirection={to}
      via={trip.via}
      originCode={line && stationCode(line, from)}
      destinationCode={line && stationCode(line, to)}
      isLoop={loop}
      label={loop ? `${direction.name ?? from} (${LOOP_WORD})` : undefined}
      loopName={loop ? (direction.name ?? from) : undefined}
      switchable={trip.isSwitchable || canDrawOtherWay}
      wayTo={loop ? null : switchWord([direction])}
      onSwitch={() => {
        if (sibling && trip.isSwitchable) onSwitch(sibling);
        else if (canDrawOtherWay) onDrawOtherWay?.();
      }}
      onClose={onClose}
      sheet={sheet}
      ride={rideFactsOf(direction, metres, timeline.between.length)}
      signboards={(direction.signboards ?? []).map(signboardUrl)}
      note={LINE_NOTES[direction.route?.routeCode ?? '']}
      entrancesOf={extras ? undefined : { trip: direction, hotspots, boardAt }} // No signs on its map.
      otherRoutes={others.map((v) => ({ id: v.id, ...directionRowParts(v) }))}
      onOtherRoute={(id) => {
        const v = others.find((o) => o.id === id);
        if (v) onOtherRoute?.(v);
      }}
    >
      {extras}
    </TimelineRouteDetailCard>
  );
}
