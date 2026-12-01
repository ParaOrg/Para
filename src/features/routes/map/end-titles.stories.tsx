import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'react';
import { useEffect, useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import type { LngLat } from '@/shared/utils/geo';

import type { Ride } from './direction-arrows';
import { EndTitles } from './end-titles';
import { HintuanPin } from './hintuan-pin';
import { StationLabels } from './station-labels';
import { CARD_SURFACE_PALE } from '../cards/livery-card';
import { endLabelsAt } from '../model/end-labels';
import { stopsBeyond } from '../model/end-marks';
import type { Hotspot } from '../model/hotspots';
import type { Direction } from '../model/routes';

import 'maplibre-gl/dist/maplibre-gl.css';

type EndTitlesProps = Omit<ComponentProps<typeof EndTitles>, 'map'> & {
  /** The first ride's stops beyond its moved Start and End too, as the open trip's (StationLabels). */
  withStops?: boolean;
  /** One of those stops picked as the ride's end, by its box's id: its pin in its label's place. */
  pickedId?: string;
  /** The trip card's rows past its ends, and the boxes they are, so a label past an end picks its row. */
  rowsBeyond?: ComponentProps<typeof StationLabels>['rowsBeyond'];
  hotspots?: readonly Hotspot[];
  /**
   * A stop's label tapped, with its row's id (StationLabels' `onPick`); apart from EndTitles' own
   * `onPick`, which the pills take and the wrapper passes on.
   */
  onPickStop?: (rowId: string) => void;
};

/**
 * The ends are DOM markers, so they need a real map to sit on. An empty
 * inline style stands in, so the story fetches no tiles (as BasemapControl's
 * do), and no line is drawn under them: the story is the ends alone.
 */
function OnAnEmptyMap({
  withStops = false,
  pickedId,
  rowsBeyond,
  hotspots = [],
  onPickStop,
  ...props
}: EndTitlesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [trip] = props.rides;
  const beyond = trip ? stopsBeyond(trip.line, trip.labelsAt, trip.pale) : [];
  const picked = beyond.find((s) => s.id === pickedId);

  useEffect(() => {
    if (!containerRef.current) return;
    const created = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      center: CENTRE,
      zoom: ZOOM,
      attributionControl: false,
    });
    setMap(created);
    return () => {
      setMap(null);
      created.remove();
    };
  }, []);

  return (
    <>
      <div ref={containerRef} className="h-full w-full" />
      {map && <EndTitles {...props} map={map} />}
      {map && withStops && trip && (
        <StationLabels
          map={map}
          selected={talaJeep([...trip.line])}
          hotspots={hotspots}
          rows={[]}
          livery="uv-express"
          pickedId={pickedId ?? null}
          rowsBeyond={rowsBeyond}
          onPick={onPickStop}
          beyond={beyond}
        />
      )}
      {map && picked && (
        <HintuanPin map={map} at={picked.at} label={picked.label} livery="uv-express" />
      )}
    </>
  );
}

const CENTRE: LngLat = [121.0539, 14.7489];
const ZOOM = 13.2;

/** Sample places only, a short ride east: Tala to Novaliches. Not read from anywhere. */
const TALA: LngLat = [121.0467, 14.7478];
const NOVALICHES: LngLat = [121.062, 14.75];
const FAIRVIEW: LngLat = [121.0594, 14.7433];
const BEHIND_TALA: LngLat = [121.0425, 14.7505];

const talaToNovaliches: readonly LngLat[] = [
  TALA,
  [121.0518, 14.7482],
  [121.0572, 14.7496],
  NOVALICHES,
];

/** A hand-made ride, as useLitRides makes one from a lit direction. */
const rideOf = (over: Partial<Ride> = {}): Ride => ({
  id: 'tala-novaliches',
  line: talaToNovaliches,
  from: 'Tala',
  to: 'Novaliches',
  fromHotspot: 'tala',
  toHotspot: 'novaliches',
  ...over,
});

const meta = {
  title: 'Features/Routes/EndTitles',
  component: OnAnEmptyMap,
  // A phone-wide strip of map; the ends sit near its middle, their pills above the circles.
  decorators: [
    (Story) => (
      <div className="relative h-[240px] w-[390px] overflow-clip bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { rides: [rideOf()], livery: 'uv-express' },
} satisfies Meta<typeof OnAnEmptyMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The ends' markers, once the map has put `count` of them there. */
const endsOf = async (root: HTMLElement, count: number): Promise<HTMLElement[]> => {
  let ends: HTMLElement[] = [];
  await waitFor(() => {
    ends = [...root.querySelectorAll<HTMLElement>('.end-title[data-end]')];
    expect(ends).toHaveLength(count);
  });
  return ends;
};

/** The end of that name and side. */
const endOf = (ends: readonly HTMLElement[], name: string, side: 'head' | 'tail'): HTMLElement => {
  const end = ends.find((e) => e.dataset.name === name && e.dataset.end === side);
  if (!end) throw new Error(`no ${side} named ${name} rendered`);
  return end;
};

/** A part of an end, by its data-part. */
const partOf = (end: HTMLElement, part: string): HTMLElement => {
  const el = end.querySelector<HTMLElement>(`[data-part="${part}"]`);
  if (!el) throw new Error(`no ${part} rendered`);
  return el;
};

/** Which icon leads a pill's name: start, end, or none. */
const iconOf = (end: HTMLElement) => {
  if (end.querySelector('[data-part="start"]')) return 'start';
  return end.querySelector('[data-part="end"]') ? 'end' : 'none';
};

/** The circle's colour: the TimelineDot inside its span. */
const circleColour = (end: HTMLElement) => {
  const dot = end.querySelector('[data-part="circle"] > span');
  if (!dot) throw new Error('no circle rendered');
  return getComputedStyle(dot).backgroundColor;
};

/** The colour a token class paints, read off a probe wearing it. */
const wornBy = (className: string) => {
  const probe = document.createElement('i');
  probe.className = className;
  document.body.append(probe);
  const colour = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return colour;
};

/** The pops run out (end-titles.css): sizes are read through their scale. */
const settled = (root: HTMLElement) =>
  Promise.all(root.getAnimations({ subtree: true }).map((animation) => animation.finished));

/** A named end's pill sits above its circle. */
const expectPillOverCircle = async (end: HTMLElement) => {
  const pill = partOf(end, 'name').getBoundingClientRect();
  const circle = partOf(end, 'circle').getBoundingClientRect();
  await expect(pill.bottom).toBeLessThan(circle.top);
};

/** Where a point falls on the map, in px from its top left: Web Mercator, 512 px a world at zoom 0. */
const projected = (at: LngLat, size: { width: number; height: number }) => {
  const world = 512 * 2 ** ZOOM;
  const x = (lng: number) => ((lng + 180) / 360) * world;
  const y = (lat: number) => {
    const rad = (lat * Math.PI) / 180;
    return (0.5 - Math.log(Math.tan(Math.PI / 4 + rad / 2)) / (2 * Math.PI)) * world;
  };
  return {
    x: size.width / 2 + x(at[0]) - x(CENTRE[0]),
    y: size.height / 2 + y(at[1]) - y(CENTRE[1]),
  };
};

/** The circle's centre is on the point: the marker is anchored at its foot, half a circle down. */
const expectCircleOn = async (root: HTMLElement, end: HTMLElement, at: LngLat) => {
  const map = root.querySelector('.maplibregl-map')?.getBoundingClientRect();
  if (!map) throw new Error('no map rendered');
  const circle = partOf(end, 'circle').getBoundingClientRect();
  const point = projected(at, map);
  await expect(circle.left + circle.width / 2 - map.left).toBeCloseTo(point.x, 0);
  await expect(circle.top + circle.height / 2 - map.top).toBeCloseTo(point.y, 0);
};

/** Both ends of a lit ride, marked: Start's pill on the head in green, End's on the tail in red. */
export const BothEnds: Story = {
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    const head = endOf(ends, 'Tala', 'head');
    const tail = endOf(ends, 'Novaliches', 'tail');
    await settled(canvasElement);
    await expect(head.dataset.testid).toBe('end-title');
    await expect(tail.dataset.testid).toBe('end-title');
    await expect(iconOf(head)).toBe('start');
    await expect(iconOf(tail)).toBe('end');
    await expect(partOf(head, 'name').textContent).toBe('Start, Tala');
    await expect(partOf(tail, 'name').textContent).toBe('End, Novaliches');
    await expect(getComputedStyle(partOf(head, 'name')).backgroundColor).toBe(
      wornBy('bg-map-hotspots-card-hintuan-surface'),
    );
    await expect(getComputedStyle(partOf(tail, 'name')).backgroundColor).toBe(
      wornBy('bg-card-red-surface'),
    );
    await expect(getComputedStyle(partOf(head, 'name')).opacity).toBe('1');
    await expect(head).not.toHaveAttribute('data-paled');
    await expect(tail).not.toHaveAttribute('data-paled');
    // Each circle in its pill's colour, Start's green and End's red, and neither takes a tap.
    await expect(circleColour(head)).toBe(wornBy('bg-map-hotspots-card-hintuan-surface'));
    await expect(circleColour(tail)).toBe(wornBy('bg-card-red-surface'));
    await expect(getComputedStyle(head).pointerEvents).toBe('none');
    await expectPillOverCircle(head);
    await expectPillOverCircle(tail);
    await expectCircleOn(canvasElement, head, TALA);
    await expectCircleOn(canvasElement, tail, NOVALICHES);
  },
};

/** A made-up box about 44 m a side around `at`: a jeep hintuan unless said otherwise. */
const boxAround = (
  id: string,
  at: LngLat,
  { informal = null, kind = 'hintuan' }: Partial<Pick<Hotspot, 'informal' | 'kind'>> = {},
): Hotspot => {
  const [x, y] = at;
  const ring: LngLat[] = [
    [x - 0.0002, y - 0.0002],
    [x + 0.0002, y - 0.0002],
    [x + 0.0002, y + 0.0002],
    [x - 0.0002, y + 0.0002],
    [x - 0.0002, y - 0.0002],
  ];
  return {
    id,
    name: id,
    informal,
    aliases: [],
    kind,
    point: { type: 'Point', coordinates: at },
    area: { type: 'Polygon', coordinates: [ring] },
    note: null,
    createdAt: '2026-11-30T00:00:00Z',
  };
};

/** The jeep from Tala to Novaliches along `line`, as the published map reads one. */
const talaJeep = (line: LngLat[]): Direction => ({
  id: 'tala-novaliches',
  routeId: 'tala-novaliches-route',
  name: 'Tala → Novaliches',
  originTerminal: null,
  destinationTerminal: null,
  shape: { type: 'LineString', coordinates: line },
  reversed: false,
  confidence: 'drawn',
  route: {
    id: 'tala-novaliches-route',
    signboard: null,
    longName: null,
    mode: 'jeepney',
    fareNote: null,
    headHotspotId: 'Tala',
    tailHotspotId: 'Novaliches',
    via: null,
    name: 'Tala – Novaliches',
  },
});

/** The ride useLitRides makes of the jeep along `line` past these boxes, its labels by endLabelsAt. */
const rideAlong = (line: LngLat[], boxes: readonly Hotspot[], over: Partial<Ride> = {}): Ride =>
  rideOf({ line, labelsAt: endLabelsAt(talaJeep(line), boxes), ...over });

const between = (a: LngLat, b: LngLat): LngLat => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const BAYAN = between(NOVALICHES, FAIRVIEW);
/** Tala to Novaliches, and on past Novaliches Bayan to its terminal by Fairview, to turn. */
const runningOn: LngLat[] = [...talaToNovaliches, BAYAN, FAIRVIEW];
/**
 * Its boxes: Tala's, Novaliches's, and past it two places of their own, as Quezon City Hall is
 * past Philcoa on the published map. A box of Novaliches's own place there would take the End.
 */
const runningOnBoxes = [
  boxAround('Tala', TALA),
  boxAround('Novaliches', NOVALICHES),
  boxAround('Novaliches Bayan', BAYAN),
  boxAround('Novaliches Terminal', FAIRVIEW, { kind: 'terminal' }),
];

/** The trip's stop labels (StationLabels), once the map has put `count` of them there. */
const stopsOf = async (root: HTMLElement, count: number): Promise<HTMLElement[]> => {
  let stops: HTMLElement[] = [];
  await waitFor(() => {
    stops = [...root.querySelectorAll<HTMLElement>('[data-testid="station-label"]')];
    expect(stops).toHaveLength(count);
  });
  return stops;
};

/** No end title stands at the line's own end: it just ends. */
const expectBareTip = async (ends: readonly HTMLElement[], tip: LngLat) => {
  await expect(ends.map((e) => e.dataset.at)).not.toContain(tip.join(','));
};

/**
 * A line that runs past its tail box, on past Novaliches Bayan to the
 * terminal by Fairview to turn, each a place of its own: the End sits beside
 * its route's own tail box, Novaliches (endLabelsAt), the last box of its
 * place the line passes; each hotspot the line passes beyond it is named on
 * its box as the trip's stops are (StationLabels), and the line's own end is
 * bare. The line on past the End is drawn as the rest is.
 */
export const LineRunsPastItsTailBox: Story = {
  args: { rides: [rideAlong(runningOn, runningOnBoxes)], withStops: true },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const tail = endOf(ends, 'Novaliches', 'tail');
    await expect(iconOf(tail)).toBe('end');
    await expect(tail).not.toHaveAttribute('data-paled');
    await expectBareTip(ends, FAIRVIEW);
    const stops = await stopsOf(canvasElement, 2);
    await expect(stops.map((s) => s.textContent)).toEqual([
      'Novaliches Bayan',
      'Novaliches Terminal',
    ]);
    for (const stop of stops) await expect(stop).not.toHaveAttribute('data-paled');
  },
};

/**
 * The same line with a ride picked on its trip that stops before the tail
 * box: Novaliches and the stops past it are all outside the ride, on the pale,
 * as the trip's stops outside a ride are; the pick's pin carries the E.
 */
export const LineRunsPastItsTailBoxRidePicked: Story = {
  args: {
    rides: [
      rideAlong(runningOn, runningOnBoxes, {
        pale: [[between(talaToNovaliches[1], talaToNovaliches[2]), ...runningOn.slice(2)]],
      }),
    ],
    withStops: true,
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const tail = endOf(ends, 'Novaliches', 'tail');
    await expect(tail).toHaveAttribute('data-paled');
    await expect(iconOf(tail)).toBe('none');
    await expect(getComputedStyle(partOf(tail, 'name')).opacity).toBe('0.6');
    for (const stop of await stopsOf(canvasElement, 2)) {
      await expect(stop).toHaveAttribute('data-paled');
    }
  },
};

/**
 * A stop past the End picked as the ride's end, Novaliches Bayan: its label gives way to the
 * pick's pin, in its place; the stop beyond it stays named.
 */
export const StopPastTheEndPicked: Story = {
  args: {
    rides: [rideAlong(runningOn, runningOnBoxes, { pale: [[BAYAN, FAIRVIEW]] })],
    withStops: true,
    pickedId: 'Novaliches Bayan',
  },
  play: async ({ canvasElement }) => {
    await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const stops = await stopsOf(canvasElement, 1);
    await expect(stops.map((s) => s.textContent)).toEqual(['Novaliches Terminal']);
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-testid="hintuan-pin"]:not(.station-label)')?.textContent,
      ).toContain('Novaliches Bayan'),
    );
  },
};

/**
 * The End mirrors the Start: a line that passes its route's own tail box, Novaliches, and then
 * Novaliches Bayan, a later box of the same place. The End sits on Bayan, the last box of the
 * place the line passes, so no box of the place is named beyond it; only the terminal by
 * Fairview, a place of its own, is, and the line's own end is bare.
 */
export const LineRunsOnToALaterBoxOfItsTailPlace: Story = {
  args: {
    rides: [
      rideAlong(runningOn, [
        boxAround('Tala', TALA),
        boxAround('Novaliches', NOVALICHES),
        boxAround('Novaliches Bayan', BAYAN, { informal: 'Novaliches' }),
        boxAround('Novaliches Terminal', FAIRVIEW, { kind: 'terminal' }),
      ]),
    ],
    withStops: true,
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const tail = endOf(ends, 'Novaliches', 'tail');
    await expect(iconOf(tail)).toBe('end');
    const [lng, lat] = (tail.dataset.at ?? '').split(',').map(Number);
    await expect(Math.abs(lng - BAYAN[0])).toBeLessThan(0.00005);
    await expect(Math.abs(lat - BAYAN[1])).toBeLessThan(0.00005);
    await expectBareTip(ends, FAIRVIEW);
    const stops = await stopsOf(canvasElement, 1);
    await expect(stops.map((s) => s.textContent)).toEqual(['Novaliches Terminal']);
  },
};

/** The line on past its End by Quezon City Hall, a stop the trip lists, to a terminal it does not. */
const pastCityHall = [
  boxAround('Tala', TALA),
  boxAround('Novaliches', NOVALICHES),
  boxAround('Quezon City Hall', BAYAN),
  boxAround('NHA Interchange', FAIRVIEW, { kind: 'terminal' }),
];

/**
 * A stop's label past the End tapped: Quezon City Hall, a row of the trip card, picks that row as
 * a stop's dot does; the terminal past it is no row, and no button.
 */
export const StopPastTheEndTapped: Story = {
  args: {
    rides: [rideAlong(runningOn, pastCityHall)],
    withStops: true,
    hotspots: pastCityHall,
    rowsBeyond: {
      before: [],
      after: [{ id: 'Quezon City Hall', label: 'Quezon City Hall', kind: 'hintuan' }],
    },
    onPickStop: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await endsOf(canvasElement, 2);
    await settled(canvasElement);
    await stopsOf(canvasElement, 2);
    const hall = canvasElement.querySelector<HTMLElement>('button[aria-label="Quezon City Hall"]');
    await expect(hall).toBeTruthy();
    if (hall) await userEvent.click(hall);
    await expect(args.onPickStop).toHaveBeenCalledWith('Quezon City Hall');
    await expect(canvasElement.querySelector('button[aria-label="NHA Interchange"]')).toBeNull();
  },
};

/** A line that starts at the depot behind Tala, before its head box. */
const startingBehind: LngLat[] = [BEHIND_TALA, ...talaToNovaliches];

/**
 * The Start mirrored: a line that starts at the depot behind Tala. The Start
 * sits beside its route's own head box, Tala; the depot it passes before it is
 * named on its box as a stop is, and the line's own start is bare.
 */
export const LineStartsBeforeItsHeadBox: Story = {
  args: {
    rides: [
      rideAlong(startingBehind, [
        boxAround('Tala', TALA),
        boxAround('Novaliches', NOVALICHES),
        boxAround('Tala Depot', BEHIND_TALA, { kind: 'terminal' }),
      ]),
    ],
    withStops: true,
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const head = endOf(ends, 'Tala', 'head');
    await expect(iconOf(head)).toBe('start');
    await expectBareTip(ends, BEHIND_TALA);
    const [depot] = await stopsOf(canvasElement, 1);
    await expect(depot.textContent).toBe('Tala Depot');
  },
};

/**
 * A stop the direction lists before its head box, Kanlaon on the street
 * behind Tala: the Start still sits on Tala's box, and Kanlaon is named on its
 * own box beyond it, as the trip lists it above the Start.
 */
export const StopListedBeforeItsHeadBox: Story = {
  args: {
    rides: [
      rideAlong(
        [BEHIND_TALA, between(BEHIND_TALA, TALA), ...talaToNovaliches],
        [
          boxAround('Tala', TALA),
          boxAround('Novaliches', NOVALICHES),
          boxAround('Kanlaon', between(BEHIND_TALA, TALA)),
        ],
      ),
    ],
    withStops: true,
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const head = endOf(ends, 'Tala', 'head');
    await expect(iconOf(head)).toBe('start');
    await expect(head).not.toHaveAttribute('data-at', BEHIND_TALA.join(','));
    await expectBareTip(ends, BEHIND_TALA);
    const [kanlaon] = await stopsOf(canvasElement, 1);
    await expect(kanlaon.textContent).toBe('Kanlaon');
  },
};

/**
 * A line that meets its head's place first at another of the place's boxes:
 * it starts behind Tala, at a box of Tala's own place, before the route's own
 * Tala box. The Start sits on that first box, where the jeep sets off, and no
 * box of the place is named beyond it.
 */
export const LineMeetsItsHeadPlaceFirstElsewhere: Story = {
  args: {
    rides: [
      rideAlong(
        [BEHIND_TALA, between(BEHIND_TALA, TALA), ...talaToNovaliches],
        [
          boxAround('Tala', TALA, { informal: 'Tala' }),
          boxAround('Novaliches', NOVALICHES),
          boxAround('Tala Phase 1', between(BEHIND_TALA, TALA), { informal: 'Tala' }),
        ],
      ),
    ],
    withStops: true,
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const head = endOf(ends, 'Tala', 'head');
    await expect(iconOf(head)).toBe('start');
    await expectBareTip(ends, BEHIND_TALA);
    await expect(canvasElement.querySelectorAll('[data-testid="station-label"]')).toHaveLength(0);
  },
};

/**
 * A ride picked backwards, its end tapped above its start on the trip
 * (`isBackwards`): the head, where the trip leaves, is the ride's End and
 * stays marked; the tail lies on the pale past the ride and loses its mark.
 */
export const RidePickedBackwards: Story = {
  args: {
    rides: [rideOf({ isBackwards: true, pale: [[talaToNovaliches[2], talaToNovaliches[3]]] })],
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const head = endOf(ends, 'Tala', 'head');
    const tail = endOf(ends, 'Novaliches', 'tail');
    await expect(iconOf(head)).toBe('end');
    await expect(partOf(head, 'name').textContent).toBe('End, Tala');
    await expect(head).not.toHaveAttribute('data-paled');
    await expect(getComputedStyle(partOf(head, 'name')).opacity).toBe('1');
    await expect(iconOf(tail)).toBe('none');
    await expect(tail).toHaveAttribute('data-paled');
    await expect(getComputedStyle(partOf(tail, 'name')).opacity).toBe('0.6');
  },
};

/**
 * Given `onPick`, as both apps give it, and a ride that says its hotspots: the pills are buttons,
 * each opening its place's routes.
 */
export const PillsAsButtons: Story = {
  args: { onPick: fn() },
  play: async ({ canvasElement, args }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    const tail = endOf(ends, 'Novaliches', 'tail');
    const head = endOf(ends, 'Tala', 'head');
    const tailButton = tail.querySelector('button');
    const headButton = head.querySelector('button');
    if (!tailButton || !headButton) throw new Error('no button rendered');
    await expect(tail).toHaveAttribute('data-opens', 'place');
    await expect(tailButton).toHaveAttribute('aria-label', 'End, Novaliches: the routes there');
    await expect(head).toHaveAttribute('data-opens', 'place');
    await expect(headButton).toHaveAttribute('aria-label', 'Start, Tala: the routes there');
    // The button takes no taps itself, its pill does (end-titles.css): the tap lands on the pill.
    await userEvent.click(partOf(tail, 'name'));
    await expect(args.onPick).toHaveBeenCalledWith('novaliches');
    await userEvent.click(partOf(head, 'name'));
    await expect(args.onPick).toHaveBeenCalledWith('tala');
  },
};

/** The list's lines carry no card's colour, but a marked end's circle and pill still wear Start's green or End's red. */
export const SelectedBlue: Story = {
  args: { livery: null },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await expect(
      getComputedStyle(partOf(endOf(ends, 'Novaliches', 'tail'), 'name')).backgroundColor,
    ).toBe(wornBy('bg-card-red-surface'));
    await expect(circleColour(endOf(ends, 'Tala', 'head'))).toBe(
      wornBy('bg-map-hotspots-card-hintuan-surface'),
    );
    await expect(circleColour(endOf(ends, 'Novaliches', 'tail'))).toBe(
      wornBy('bg-card-red-surface'),
    );
  },
};

/**
 * A ride cut short on its trip, both of the trip's ends outside it: the line
 * there is the card's pale (`pale`), so the circles ring in it and the pills
 * are the Label's Unselected, at 60%, with no S or E (the picks' pins carry
 * those).
 */
export const EndsOnThePale: Story = {
  args: {
    rides: [
      rideOf({
        pale: [
          [talaToNovaliches[0], talaToNovaliches[1]],
          [talaToNovaliches[2], talaToNovaliches[3]],
        ],
      }),
    ],
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    for (const end of [endOf(ends, 'Tala', 'head'), endOf(ends, 'Novaliches', 'tail')]) {
      await expect(end).toHaveAttribute('data-paled');
      await expect(iconOf(end)).toBe('none');
      await expect(getComputedStyle(partOf(end, 'name')).opacity).toBe('0.6');
      await expect(circleColour(end)).toBe(wornBy(CARD_SURFACE_PALE['uv-express']));
      await expectPillOverCircle(end);
    }
    await expect(partOf(endOf(ends, 'Tala', 'head'), 'name').textContent).toBe('Tala');
  },
};

/**
 * A start picked alone, no ride yet (`isUnmarked`): the whole line is on the
 * pale, and both of the trip's ends lose their Start and End, the start's pin the
 * one Start.
 */
export const StartAlone: Story = {
  args: { rides: [rideOf({ isUnmarked: true, pale: [talaToNovaliches] })] },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    await settled(canvasElement);
    for (const end of [endOf(ends, 'Tala', 'head'), endOf(ends, 'Novaliches', 'tail')]) {
      await expect(end).toHaveAttribute('data-paled');
      await expect(iconOf(end)).toBe('none');
      await expect(getComputedStyle(partOf(end, 'name')).opacity).toBe('0.6');
      await expect(circleColour(end)).toBe(wornBy(CARD_SURFACE_PALE['uv-express']));
    }
    await expect(canvasElement.querySelector('.sr-only')).toBeNull();
  },
};

/** A train ride: both ends are stations, their sign codes in a pill of their own before the Start or End pill. */
export const TrainRide: Story = {
  args: {
    livery: 'light-rail-way-one',
    rides: [
      rideOf({
        id: 'lrt-1',
        from: 'Roosevelt',
        to: 'Monumento',
        routeCode: 'LRT-1',
      }),
    ],
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 2);
    const head = endOf(ends, 'Roosevelt', 'head');
    const tail = endOf(ends, 'Monumento', 'tail');
    await settled(canvasElement);
    await expect(partOf(head, 'code').textContent).toBe('GL02');
    await expect(partOf(tail, 'code').textContent).toBe('GL04');
    await expect(iconOf(head)).toBe('start');
    await expect(iconOf(tail)).toBe('end');
    // With a code, the word stays in the name's pill; the code has a pill of its own.
    await expect(partOf(head, 'name').contains(partOf(head, 'start'))).toBe(true);
    await expect(partOf(tail, 'name').contains(partOf(tail, 'end'))).toBe(true);
    await expect(circleColour(tail)).toBe(wornBy('bg-card-red-surface'));
  },
};

/**
 * Two lit rides leaving one place, Tala: it is named once, by the first ride
 * to reach it, and the other ride's start there keeps its circle, bare.
 */
export const TwoRidesSharingAnEnd: Story = {
  args: {
    rides: [
      rideOf(),
      rideOf({
        id: 'tala-fairview',
        line: [TALA, [121.0508, 14.7448], FAIRVIEW],
        to: 'SM Fairview',
      }),
    ],
  },
  play: async ({ canvasElement }) => {
    const ends = await endsOf(canvasElement, 4);
    await settled(canvasElement);
    // Three names for four ends; Tala's second is a circle with no pill.
    await expect(ends.filter((e) => e.dataset.testid === 'end-title')).toHaveLength(3);
    const talas = ends.filter((e) => e.dataset.name === 'Tala');
    await expect(talas).toHaveLength(2);
    await expect(talas.filter((e) => e.dataset.testid === 'end-title')).toHaveLength(1);
    const bare = talas.find((e) => e.dataset.testid === 'end-circle');
    await expect(bare?.querySelector('[data-part="name"]')).toBeNull();
    await expect(bare?.querySelector('[data-part="circle"]')).not.toBeNull();
    // Every end still has its circle.
    await expect(canvasElement.querySelectorAll('[data-part="circle"]')).toHaveLength(4);
    await expect(partOf(endOf(ends, 'SM Fairview', 'tail'), 'name').textContent).toBe(
      'End, SM Fairview',
    );
  },
};
