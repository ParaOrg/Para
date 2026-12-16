import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import type { LngLat } from '@/shared/utils/geo';

import { rideEnds, type Ride } from './direction-arrows';
import { PHOTO_DOT, PHOTO_RAIL } from './photo-looks';
import {
  RouteLineEndingsLabel,
  type RouteLineEndingsLabelVariant,
} from './route-line-endings-label';
import { useMapMarker, useMarkerElement } from './use-map-marker';
import { END_SIGN_LOOK } from '../cards/end-sign';
import { CARD_SURFACE, CARD_SURFACE_PALE } from '../cards/livery-card';
import { TimelineDot } from '../cards/timeline-dot';
import type { Livery } from '../model/liveries';
import { stationCode } from '../model/rail-codes';
import { isRailLine } from '../model/routes';

import './end-titles.css';

/**
 * Each lit ride's ends: a circle at each, and over the named ones Figma's
 * RouteLineEndingsLabels (3848:12135), a pill over the circle, its pointer at
 * the circle. The Start sits on the first box of its head's place the line
 * passes, and the End on the last box of its tail's place, whether or not
 * the line passes the route's own box, not where the line starts or stops
 * (Ride's `labelsAt`, endLabelsAt), except where the line passes no box of
 * the place: there it stays at the line's own end. Past a label that moved,
 * the line's own end is bare, and the hotspots it passes there are named as
 * the trip's stops (StationLabels' `beyond`). A ride picked on the trip
 * leaves a label outside it Unselected, its S or E on the pick's pin
 * (endMark).
 *
 * The circle is the hintuan's own — the card timeline's TimelineDot, as the
 * dots along the line (StationLabels) and the picked hintuan's circle
 * (HintuanPin) are. A named end's is its pill's colour, Start's green or
 * End's red; a bare one is ringed in what the line wears: the card's colour
 * (`livery`), the selected blue with none, and the card's pale at the far
 * end of a ride past a picked hintuan, along the rest drawn in it (Ride.pale,
 * useRideRest), as the dots along the rest are; and at the start too, since
 * a ride's start can be picked. The ends match the hintuan circle so they are
 * consistent and reusable (the owner's call). 24 across at every zoom, since
 * the pills show at every zoom.
 *
 * Each name says which end it is: a Head Route, Start's green with a white
 * "Start" pill, where a ride starts; a Tail Route, End's red with a white
 * "End" pill, where it goes, whatever the line; white words on both, and the
 * pointer the same (RouteLineEndingsLabel). They read as the RouteCard does: where a ride
 * starts, the top of its timeline, is the card's title; where it goes is one
 * of the card's rows. Every lit line's ends are marked, a list's in the
 * selected blue too (the owner's call). A ride a picked hintuan stops short
 * ends there, End's pill before the hintuan's name (HintuanPin), so its own tail
 * keeps its name without one (the owner's call); a ride started at a picked
 * hintuan, Start's pill on its pin, leaves its head the same way. Either is an
 * end on the pale (`paled`), so it wears the label's Unselected, its pill at
 * 60%, as the names along the pale are (the Label's Unselected, Figma
 * 4200:13645; the owner's call). A start picked alone, no ride yet, leaves
 * both its trip's ends without them, the start's pin the one S, and on the
 * pale with the whole line (the owner's call). A place two rides share is
 * named by the first to reach it (`rideEnds`), so a trip's change of ride is
 * the earlier ride's tail, as it sits under the start on the timeline; the
 * other ride's end there keeps its circle, bare.
 *
 * DOM markers, like the picked hintuan's circle (HintuanPin), 256 across at
 * most, as the pin's label is. Each place is named once (`rideEnds`). A list
 * of twenty routes is forty of these. TODO: count them in the cheap-phone
 * timer, with the dots along a trip (StationLabels).
 *
 * Given `onPick`, a pill whose ride says which hotspot it ends at is a
 * button: a tap opens that place (the owner's call), and the map beneath
 * never hears it (marker-tap.ts). Without one, or a hotspot, it takes no
 * taps, and a tap on it reaches the line or the box beneath; the circle never
 * takes one, as the picked hintuan's does not.
 *
 * TODO: how a focused or pressed pill looks is the owner's to design; until
 * then it is the browser's own focus ring.
 */
export function EndTitles({
  map,
  rides,
  livery = null,
  onPick,
}: {
  map: MapLibreMap;
  rides: readonly Ride[];
  /**
   * The card's colour what is lit wears: the circles ringed in it, End's
   * label in it. Null, the list's selected blue, worn the same way.
   */
  livery?: Livery | null;
  onPick?: (hotspotId: string) => void;
}) {
  // A train's ends are stations: each named with its sign code, GL02, as
  // Figma's CodeSign draws it (4073:7215); null for a jeepney's, the ferry's,
  // and a station the table does not know.
  const codeAt = (rideId: string | null, name: string): string | null => {
    const line = rides.find((r) => r.id === rideId)?.routeCode;
    return isRailLine(line) ? stationCode(line, name) : null;
  };
  return (
    <>
      {rideEnds(rides).map(({ end, name, named, at, hotspotId, of, paled, isMarked, mark }) => {
        const handlePick = onPick && hotspotId ? () => onPick(hotspotId) : undefined;
        return (
          <EndTitle
            // The ride's own end: two rides can end at one point under one name (a route's two ways round).
            key={`${of ?? name}:${end}@${at.join(',')}`}
            map={map}
            at={at}
            name={name}
            named={named}
            head={end === 'from'}
            // An end the ride picked on its trip doesn't reach, or a trip whose start stands alone: the S or E is on a pick's pin.
            marked={isMarked}
            mark={mark}
            livery={livery}
            codeSign={codeAt(of, name)}
            paled={paled}
            onPick={handlePick}
          />
        );
      })}
    </>
  );
}

/** The circle across: TimelineDot at rest (timeline-dot.tsx), its centre on the point. */
const DOT_PX = 24;

/** What a pill's button says before the name: which end, as its icon shows it. */
const SPOKEN = {
  head: 'Start, ',
  tail: 'End, ',
  default: '',
  unselected: '',
} satisfies Record<RouteLineEndingsLabelVariant, string>;

/** The selected blue's ring, Map/RouteLine/surface-selected, with no card's colour on. */
const LIT_RAIL = 'bg-map-route-line-surface-selected';

function EndTitle({
  map,
  at,
  name,
  named,
  head,
  marked,
  mark,
  livery,
  codeSign,
  paled,
  onPick,
}: {
  map: MapLibreMap;
  at: LngLat;
  name: string;
  /** The one of its place that carries the name: a pill over the circle. */
  named: boolean;
  /** Where the ride starts (Head Route), or where it goes (Tail Route). */
  head: boolean;
  /** Start's or End's pill before the name: a Head or a Tail Route; else Default, or Unselected when `paled`. */
  marked: boolean;
  /** Which it wears when marked: Start's, or End's (rideEnds' `mark`). */
  mark: 'start' | 'end';
  livery: Livery | null;
  /** A train station's sign code, before its name (RouteLineEndingsLabel's CodeSign). */
  codeSign: string | null;
  /** Outside the ride: the circle ringed in the card's pale, the pill at 60%. */
  paled: boolean;
  onPick?: () => void;
}) {
  const el = useMarkerElement(named ? 'end-title' : 'end-circle', 'end-title');
  // The circle is the marker's foot: its bottom half a radius below the
  // point, so the centre sits on it, the pill above.
  useMapMarker(map, el, at, { anchor: 'bottom', offset: [0, DOT_PX / 2], onTap: onPick });
  // Said on the marker for the suites: which end, of which name, where, and
  // what it wears. The name can pass to another ride's end (rideEnds names
  // the first to reach a place), so the test id follows.
  const opensWhat = onPick ? 'place' : '';
  useEffect(() => {
    el.setAttribute('data-testid', named ? 'end-title' : 'end-circle');
    el.setAttribute('data-name', name);
    el.setAttribute('data-end', head ? 'head' : 'tail');
    el.setAttribute('data-opens', opensWhat);
    el.setAttribute('data-at', `${at[0]},${at[1]}`);
    el.toggleAttribute('data-paled', paled);
  }, [el, named, name, head, opensWhat, at, paled]);
  const lineRail = livery
    ? paled
      ? CARD_SURFACE_PALE[livery]
      : `${CARD_SURFACE[livery]} ${PHOTO_RAIL[livery]}`
    : LIT_RAIL;
  // A named end's circle wears its pill's colour, Start's green or End's red.
  const rail = named && marked ? END_SIGN_LOOK[mark].surface : lineRail;
  const markedAs = mark === 'start' ? 'head' : 'tail';
  // Unmarked outside the ride, the Label's Unselected: the pill at 60%.
  const unmarked: RouteLineEndingsLabelVariant = paled ? 'unselected' : 'default';
  const variant: RouteLineEndingsLabelVariant = marked ? markedAs : unmarked;
  const Pill = onPick ? 'button' : 'div';
  return createPortal(
    <>
      {named && (
        <Pill
          {...(onPick
            ? {
                type: 'button' as const,
                // The code is only on the map: the button says it too.
                'aria-label': `${SPOKEN[variant]}${codeSign && marked ? `${codeSign} ` : ''}${name}: the routes there`,
              }
            : {})}
          className="flex max-w-64 flex-col items-center"
        >
          <RouteLineEndingsLabel
            variant={variant}
            name={name}
            livery={livery}
            codeSign={codeSign}
          />
        </Pill>
      )}
      {/*
        The circle at the point, the pill's pointer at its ring: 13 below the
        pill — the pointer's 11 past the pill's edge (RouteLineEndingsLabel)
        and the 2 between its tip and the ring (Figma 3847:11777). Decoration:
        the pill names the end, and a bare circle has nothing to say.
      */}
      <span
        aria-hidden
        data-part="circle"
        className={'end-title-circle flex justify-center' + (named ? ' mt-3.25' : '')}
      >
        <TimelineDot rail={rail} isTucked={false} centre={PHOTO_DOT} />
      </span>
    </>,
    el,
  );
}
