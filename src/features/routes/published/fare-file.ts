import * as z from 'zod/mini';

import {
  FARE_FILE_SCHEMA,
  fareFileSchema,
  type DistanceRule,
  type FareFile,
} from './fare-file-schema';
import { MAP_FILE_TOO_NEW } from './map-file';
import { pesoRange } from '../model/peso';
import { stationKey } from '../model/rail-fares';

/*
 * How a ride is priced from the fares file alone: what the commuter apps' core does, written here
 * for it to be ported from and held to by the parity cases. The website prices from its own tables
 * (fares.ts, rail-fares.ts) and loads none of this.
 */

/** A ride to price: a train's by its line and stations, any other's by its metres. */
export interface FareRide {
  mode: string;
  /** The route's line, `LRT-1` (its `route_code`); null for a route of no line. */
  line: string | null;
  metres: number;
  /** The stations ridden between, as the map names them; null where the ride has none. */
  from: string | null;
  to: string | null;
  /** The day of the ride, Manila's, `YYYY-MM-DD`. */
  date: string;
}

/** A ride's pesos as the cards write them. */
export interface FareTexts {
  regular: string;
  discounted: string;
}

const outlineSchema = z.object({ schema: z.number() });

/** The fares file as read from `raw`; throws for a newer shape, another one, or a file it cannot read whole. */
export function readFareFile(raw: unknown): FareFile {
  const outline = outlineSchema.safeParse(raw);
  if (outline.success && outline.data.schema > FARE_FILE_SCHEMA) throw new Error(MAP_FILE_TOO_NEW);
  return fareFileSchema.parse(raw);
}

/** The newest entry that has begun by `date`; undefined when none has. */
const inForce = <T extends { from: string }>(entries: readonly T[], date: string): T | undefined =>
  entries.findLast(({ from }) => from <= date);

/** The fare for `km` whole kilometres, `percent` of it paid: the share is taken, then it is rounded, half up. */
function fareForKm(km: number, rule: DistanceRule, percent: number): number {
  const full = rule.minimum + rule.perKm * Math.max(0, km - rule.minimumKm);
  return Math.round((full * percent) / (100 * rule.roundTo)) * rule.roundTo;
}

/** A part km is counted down and up, so a ride's fare is a range. */
function distanceFare(metres: number, rule: DistanceRule): FareTexts {
  const range = (percent: number) =>
    pesoRange(
      fareForKm(Math.floor(metres / 1000), rule, percent),
      fareForKm(Math.ceil(metres / 1000), rule, percent),
    );
  return { regular: range(100), discounted: range(100 - rule.discountPercent) };
}

function stationFare(
  { stations, tables }: FareFile['byStation'][number],
  { from, to, date }: FareRide,
): FareTexts | null {
  const indexOf = (name: string | null) =>
    name === null
      ? -1
      : stations.findIndex((names) => names.some((n) => stationKey(n) === stationKey(name)));
  const table = inForce(tables, date);
  const [row, column] = [indexOf(from), indexOf(to)];
  if (!table || row < 0 || column < 0) return null;
  const range = ({ card, ticket }: typeof table.regular) => {
    const [low, high] = [card[row][column], ticket[row][column]];
    return low === null || high === null ? null : pesoRange(low, high);
  };
  const [regular, discounted] = [range(table.regular), range(table.discounted)];
  return regular === null || discounted === null ? null : { regular, discounted };
}

/** What a ride costs by the file: `free`, its pesos, or null where the file has no fare for it. */
export function fareFromFile(file: FareFile, ride: FareRide): FareTexts | 'free' | null {
  if (file.free.some(({ mode }) => mode === ride.mode)) return 'free';
  const line = file.byStation.find((entry) => entry.line === ride.line);
  if (line) return stationFare(line, ride);
  const rules = file.byDistance.find((entry) => entry.mode === ride.mode)?.rules ?? [];
  const rule = inForce(rules, ride.date);
  return rule ? distanceFare(ride.metres, rule) : null;
}
