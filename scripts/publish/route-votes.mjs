// Each route's votes for the index the app reads (ADR 0017), from the rows
// public.route_vote_counts() answers: counts per approved route, and only from
// ROUTE_VOTES_SHOWN_FROM votes, which the database already holds to. The
// publish holds them to it again, so a route with fewer never reaches a file
// even if the database's rule were loosened, and checks each count is one.
import {
  ROUTE_VOTES_SHOWN_FROM,
  routeVotesSchema,
} from '../../src/features/routes/model/route-vote-schema.ts';

/** Says why the votes cannot be published. The publish prints it and stops. */
export class RouteVotesError extends Error {}

/**
 * The index's `route_votes`: `{ [routeId]: { yes, maybe, no } }`, keyed in id
 * order so the file is the same each run, for the routes on the map with
 * enough votes. Null when none has: the key is then left out of the file.
 */
export function routeVotesOf(rows, routeIds) {
  const block = {};
  const sorted = [...rows].sort((a, b) => (a.route_id < b.route_id ? -1 : 1));
  for (const row of sorted) {
    const votes = routeVotesSchema.safeParse({
      yes: row.yes_count,
      maybe: row.maybe_count,
      no: row.no_count,
    });
    if (!votes.success || typeof row.route_id !== 'string') {
      throw new RouteVotesError(
        `FAIL  route_vote_counts answered a row that is not counts: ${JSON.stringify(row)}`,
      );
    }
    const { yes, maybe, no } = votes.data;
    if (yes + maybe + no < ROUTE_VOTES_SHOWN_FROM || !routeIds.has(row.route_id)) continue;
    block[row.route_id] = { yes, maybe, no };
  }
  return Object.keys(block).length ? block : null;
}
