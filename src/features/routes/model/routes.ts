import type { LngLat, Segment } from '@/shared/utils/geo';
import { haversine, joinSegments } from '@/shared/utils/geo';

import { BUSWAY_LINES, BUSWAY_MODES, lineOfMode } from './busway';
import type { RouteRow, UnnamedDirectionRow } from './direction-row-schema';
import type { Direction, TransportMode } from './direction-schema';

export type { Direction, RouteSummary, TransportMode } from './direction-schema';
export type { RouteRow, UnnamedDirectionRow } from './direction-row-schema';
export type { LineStringGeoJSON } from './geojson-schema';

/**
 * The train lines (0011): LRT-1, LRT-2 and MRT-3, each a route whose `routeCode` names its line. A
 * train runs on its own track and stops only at its own stations, so everything that asks which
 * hintuans a line passes asks `servedBy` too.
 */
const RAIL_MODES: readonly TransportMode[] = ['lrt', 'mrt'];

/** The lines a routeCode or a station's `line` may name; 0011 holds `hotspot.line` to them. */
export const RAIL_LINES = ['LRT-1', 'LRT-2', 'MRT-3'] as const;
export type RailLine = (typeof RAIL_LINES)[number];
export const isRailLine = (code: string | null | undefined): code is RailLine =>
  RAIL_LINES.some((line) => line === code);

/** The train line a direction's route runs on, by its routeCode; null for every other route. */
export const railLineOf = (v: Pick<Direction, 'route'>): RailLine | null => {
  const code = v.route?.routeCode;
  return isRailLine(code) ? code : null;
};

export const isRail = (mode: TransportMode | null | undefined): boolean =>
  !!mode && RAIL_MODES.includes(mode);

/**
 * The ferry lines (0012): the Pasig River Ferry, PRFS. A ferry runs on the river as a train on its
 * track, stopping only at its own stations, so it is a line as a train is.
 */
export const FERRY_MODES: readonly TransportMode[] = ['ferry'];
export const FERRY_LINES = ['PRFS'] as const;

/** Every mode that runs on a line of its own: the trains, the ferry and the busway. */
export const LINE_MODES = [...RAIL_MODES, ...FERRY_MODES, ...BUSWAY_MODES] as const;
/** Every line a routeCode or a station's `line` may name; 0011, 0012 and edsa_carousel hold `hotspot.line` to them. */
export const LINES: readonly string[] = [...RAIL_LINES, ...FERRY_LINES, ...BUSWAY_LINES];

export const isLineMode = (mode: TransportMode | null | undefined): boolean =>
  !!mode && LINE_MODES.includes(mode);
export const isFerry = (mode: TransportMode | null | undefined): boolean =>
  !!mode && FERRY_MODES.includes(mode);

/**
 * A line's own words under its trip's tiles, fixed: never a live status,
 * since nothing may look like live tracking (the owner's rule). The ferry
 * stops for weather, holidays and repairs often, and MMDA says when.
 */
export const LINE_NOTES: Readonly<Record<string, string>> = {
  PRFS: 'Mon–Sat, daytime · Suspended in bad weather: check MMDA',
};

/** What `servedBy` reads of a route. `routeCode` is absent from files published before 0011. */
export interface ServedRoute {
  mode: TransportMode;
  routeCode?: string | null;
  /** A loop (0021): its terminals are places on it like any hintuan. Absent on every other route. */
  isLoop?: boolean;
}

/**
 * The word a commuter and an editor read for a loop, where a two-ended
 * route's direction would stand ("Papunta"): the owner's, 2026-10-17. The
 * concept stays "loop" in code and the glossary.
 */
export const LOOP_WORD = 'Ikot';

/**
 * How far a loop's last point may stand from its first for the line to count
 * as closed, in metres: the tolerance loop-closing.ts already uses, and what
 * "Close the loop" closes to (0 m). 0021 cannot read geometry, so the save
 * and the publish check it, not the database.
 */
export const LOOP_CLOSED_M = 15;

/** Whether a line is a closed ring a loop can use: three points or more, ending where it began. */
export function isClosedLine(line: readonly LngLat[]): boolean {
  return line.length >= 3 && haversine(line[0], line[line.length - 1]) <= LOOP_CLOSED_M;
}

/** Whether a direction, or anything that carries its route, belongs to a loop. */
export function isLoop(v: { route?: { isLoop?: boolean } | null }): boolean {
  return v.route?.isLoop === true;
}

/**
 * Whether a direction of this route stops at this hintuan, beyond passing within reach of its box.
 * A line — a train, the ferry, the Carousel — stops only at its own stations, so it never picks up
 * the jeep hintuans under its track, along its river or its busway. A road route — a jeep, a bus —
 * stops at every hintuan it passes, a train's or the Carousel's station too, never a ferry's (ADR
 * 0010). A train or ferry names its line in its routeCode, the Carousel by its mode; none, nowhere.
 */
export function servedBy(hotspot: { line?: string | null }, route: ServedRoute): boolean {
  const line = hotspot.line ?? null;
  if (!isLineMode(route.mode)) return line === null || !FERRY_LINES.some((f) => f === line);
  return line !== null && line === (route.routeCode ?? lineOfMode(route.mode));
}

/** Spaced en dash. R3: applied by the app, never typed, so it cannot vary. */
export const DASH = '–';

/**
 * A loop's name: its signboard, which it must have, and its via when another
 * loop has the same signboard. A loop has no ends to read a name from, so the
 * signboard is the name (`UP – Ikot`) and nothing is generated.
 */
export function loopName(signboard: string | null | undefined, via?: string | null): string {
  const base = signboard?.trim() || '(unnamed)';
  return via && via.trim() ? `${base} via ${via.trim()}` : base;
}

/**
 * One direction as the editor lists it: what the map, the cards, the links
 * and a save need to know about every direction, without its drawing. The
 * drawing — the clicks and the road between each pair — is read on its own
 * when a direction is opened (DirectionDrawing, live.ts withDrawing): it is
 * half of every row, and the editor lists a thousand rows to open one. Its
 * route carries the generated name (nameDirections, route-names.ts).
 */
export type DirectionRow = Omit<UnnamedDirectionRow, 'route'> & {
  route: RouteRow & { name: string };
};

/** A direction with its drawing, for reopening and re-saving it. */
export type DirectionDrawing = DirectionRow & {
  controlPoints: LngLat[];
  segments: Segment[];
};

/** Whether a direction has a line to draw, as opposed to being a slot. */
export function isDrawn(v: Direction & { segments?: Segment[] | null }): boolean {
  return directionLine(v).length > 1;
}

/**
 * The places a direction runs from and to, as its generated name says them —
 * `Tala → SM Fairview` — so a list reads exactly what the card's title will.
 * Falls back to the route's name, read the way this direction rides it, for a
 * row that has no direction name (a file from before names were generated).
 */
export function directionEnds(v: Direction): { from: string; to: string } {
  // A loop has no ends: the row reads its name, then the word for going round.
  if (isLoop(v)) return { from: v.name ?? v.route?.name ?? '', to: LOOP_WORD };
  const [from, to] = (v.name ?? '').split(' → ');
  if (from && to) return { from, to };
  const [head = '', tail = ''] = (v.route?.name ?? '').replace(/ via .*$/, '').split(` ${DASH} `);
  return v.reversed ? { from: tail, to: head } : { from: head, to: tail };
}

/** The hotspots a direction runs from and to: its route's head and tail, the way it rides them. */
export function directionEndHotspots(v: Direction): {
  fromHotspot: string | null;
  toHotspot: string | null;
} {
  const head = v.route?.headHotspotId ?? null;
  const tail = v.route?.tailHotspotId ?? null;
  return v.reversed
    ? { fromHotspot: tail, toHotspot: head }
    : { fromHotspot: head, toHotspot: tail };
}

/** Geometry to draw: the stored shape, or rebuilt from segments when the row has them. */
export function directionLine(v: Direction & { segments?: Segment[] | null }): LngLat[] {
  if (v.shape?.coordinates?.length) return v.shape.coordinates;
  return joinSegments(v.segments ?? []);
}
