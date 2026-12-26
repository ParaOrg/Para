import * as z from 'zod/mini';

const lineSchema = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(z.tuple([z.number(), z.number()])),
});

/** What is said of every ride. */
const FACTS = {
  id: z.string(),
  contributor_id: z.nullable(z.string()),
  started_at: z.string(),
  ended_at: z.string(),
  received_at: z.string(),
  vehicle: z.nullable(z.string()),
  start_name: z.nullable(z.string()),
  end_name: z.nullable(z.string()),
  description: z.nullable(z.string()),
  distance_m: z.number(),
  moving_s: z.number(),
  standing_s: z.number(),
  lost_s: z.number(),
  point_count: z.number(),
  hidden_at: z.nullable(z.string()),
  hidden_note: z.nullable(z.string()),
  /** The fare its contributor said they paid, in pesos, or null when they said none. */
  fare_php: z.nullable(z.number()),
};
/** The routes and hintuans drawn from it: only whether there is one is read. */
const USES = { contribution_use: z.array(z.object({ id: z.string() })) };
/** Where a ride is, asked for only while something may be drawn from it. */
const PLACE = {
  line: z.nullable(lineSchema),
  west: z.nullable(z.number()),
  south: z.nullable(z.number()),
  east: z.nullable(z.number()),
  north: z.nullable(z.number()),
};
export const WITHDRAWN_COLUMNS = [
  ...Object.keys(FACTS),
  'consent_withdrawn_at',
  'contribution_use(id)',
].join(', ');
export const AVAILABLE_COLUMNS = [WITHDRAWN_COLUMNS, ...Object.keys(PLACE)].join(', ');

export const contributionRowSchema = z.pipe(
  z.union([
    z.object({ ...FACTS, ...USES, ...PLACE, consent_withdrawn_at: z.null() }),
    z.object({ ...FACTS, ...USES, consent_withdrawn_at: z.string() }),
  ]),
  z.transform((row) => ({
    id: row.id,
    /** The phone's whole identity: for blocking it, never shown. */
    contributorId: row.contributor_id,
    /** The phone, as the studio shows it: the first six characters of its identity, never more. */
    phoneCode: row.contributor_id?.slice(0, 6) ?? null,
    startedAt: Date.parse(row.started_at),
    endedAt: Date.parse(row.ended_at),
    receivedAt: Date.parse(row.received_at),
    vehicle: row.vehicle,
    startName: row.start_name ?? '',
    endName: row.end_name ?? '',
    description: row.description ?? '',
    distanceM: row.distance_m,
    movingSeconds: row.moving_s,
    standingSeconds: row.standing_s,
    lostSeconds: row.lost_s,
    pointCount: row.point_count,
    farePhp: row.fare_php,
    /** Whether a route or a hintuan was drawn from it and saved. */
    isUsed: row.contribution_use.length > 0,
    // A withdrawn ride has no place on the map: nothing new may be traced from it.
    line: row.consent_withdrawn_at === null ? (row.line?.coordinates ?? null) : null,
    box:
      row.consent_withdrawn_at !== null ||
      row.west === null ||
      row.south === null ||
      row.east === null ||
      row.north === null
        ? null
        : ([row.west, row.south, row.east, row.north] as const),
    /** When an editor hid it; hidden is not deleted, and Show again undoes it. */
    hiddenAt: row.hidden_at === null ? null : Date.parse(row.hidden_at),
    hiddenNote: row.hidden_note ?? '',
    /** Whether anything new may be drawn from it: without that it has no place on the map. */
    isAvailable: row.consent_withdrawn_at === null,
    /** Whether that is known to be because its contributor withdrew their consent. */
    isWithdrawn: row.consent_withdrawn_at !== null,
    /** When its contributor withdrew their consent: nothing new is drawn from it, for good. */
    consentWithdrawnAt:
      row.consent_withdrawn_at === null ? null : Date.parse(row.consent_withdrawn_at),
  })),
);
export type ContributionRow = z.infer<typeof contributionRowSchema>;

/**
 * The two halves of the list as one, newest first. A ride withdrawn between the two requests is in
 * both: the withdrawn one is kept, so nothing is drawn from it.
 */
export function newestFirst(
  available: readonly ContributionRow[],
  withdrawn: readonly ContributionRow[],
): ContributionRow[] {
  const byId = new Map([...available, ...withdrawn].map((row) => [row.id, row]));
  return [...byId.values()].sort((a, b) => b.receivedAt - a.receivedAt || (a.id < b.id ? -1 : 1));
}
